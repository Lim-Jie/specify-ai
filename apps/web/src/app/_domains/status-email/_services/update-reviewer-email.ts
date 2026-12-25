import { NO_REPLY_EMAIL } from "@/lib/mailer/constants";
import { mailer } from "@/lib/mailer/client";
import {
  ReviewerEmailConfirmationEmail,
  type ReviewerEmailConfirmationEmailProps,
} from "@/lib/mailer/templates/reviewer-email-confirmation";
import type { Mailer } from "@/lib/mailer/types";
import {
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import {
  checkRateLimit,
  refundRateLimit,
  type RateLimitAction,
} from "@/server/rate-limit/check-rate-limit";
import { render } from "@react-email/components";
import { prisma } from "@workspace/db";
import { createElement } from "react";

import {
  readReviewerEmailState,
  type ReviewerEmailState,
} from "../_helpers/reviewer-email-state";
import { buildConfirmLink } from "../_helpers/status-email-links";
import { hashEmail, normalizeEmail } from "../_helpers/status-email-token";

type RateLimiter = {
  check: (
    bucketKey: string,
    action: RateLimitAction,
  ) => Promise<{ allowed: boolean }>;
  refund: (bucketKey: string, action: RateLimitAction) => Promise<void>;
};

const RATE_LIMITER: RateLimiter = {
  check: checkRateLimit,
  refund: refundRateLimit,
};

// Requests whose IP is unknown share one bucket rather than skip the limit.
const UNKNOWN_IP = "unknown";

const TOO_MANY_MESSAGE =
  "Too many confirmation emails were sent. Try again later.";

/**
 * Sets the address a Reviewer's status emails go to, or clears it with null,
 * and sends a confirmation to a new address. Nothing else is ever sent to an
 * address before it is confirmed. A changed address starts over: unconfirmed,
 * and not unsubscribed. The caller has already checked who may do this.
 *
 * The address may be a stranger's, so confirmations are limited per address,
 * per Project and per client IP, and the limits are checked before anything
 * is written: a refused request changes nothing.
 */
export async function updateReviewerEmail(
  {
    reviewerId,
    email,
    ip,
  }: { reviewerId: string; email: string | null; ip: string | null },
  db: typeof prisma = prisma,
  mail: Mailer = mailer,
  limiter: RateLimiter = RATE_LIMITER,
) {
  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    select: {
      projectId: true,
      isActive: true,
      email: true,
      emailConfirmedAt: true,
      emailUnsubscribedAt: true,
    },
  });
  if (!reviewer) throw new NotFoundError("User not found.");

  if (email === null) {
    await db.reviewer.update({
      where: { id: reviewerId },
      data: { email: null, emailConfirmedAt: null, emailUnsubscribedAt: null },
    });
    return toResult("none", false);
  }

  if (!reviewer.isActive) {
    throw new PreconditionFailedError(
      "Restore this user's access before adding an email address.",
    );
  }

  const address = normalizeEmail(email);
  const isSame = reviewer.email === address;
  if (isSame && readReviewerEmailState(reviewer) === "confirmed") {
    return toResult("confirmed", false);
  }

  // The IP first, the cheapest to vary, and a refused request gives back what
  // the buckets before it counted: a flood from one source cannot use up an
  // address's or a Project's confirmations for a real client.
  const checks: Array<[string, RateLimitAction]> = [
    [ip ?? UNKNOWN_IP, "status-email-ip"],
    [hashEmail(address), "status-email-address"],
    [reviewer.projectId, "status-email-project"],
  ];
  for (const [index, [key, action]] of checks.entries()) {
    const { allowed } = await limiter.check(key, action);
    if (!allowed) {
      await Promise.all(
        checks
          .slice(0, index)
          .map(([passedKey, passedAction]) =>
            limiter.refund(passedKey, passedAction),
          ),
      );
      throw new PreconditionFailedError(TOO_MANY_MESSAGE);
    }
  }

  if (!isSame) {
    await db.reviewer.update({
      where: { id: reviewerId },
      data: {
        email: address,
        emailConfirmedAt: null,
        emailUnsubscribedAt: null,
      },
    });
  }

  const body = await render(
    createElement<ReviewerEmailConfirmationEmailProps>(
      ReviewerEmailConfirmationEmail,
      { confirmLink: buildConfirmLink({ reviewerId, email: address }) },
    ),
  );
  await mail.emails.send({
    from: NO_REPLY_EMAIL,
    to: address,
    subject: "Confirm your email address",
    body,
  });

  // A re-sent confirmation keeps an unsubscribed address unsubscribed until
  // its owner confirms again.
  return toResult(isSame ? readReviewerEmailState(reviewer) : "pending", true);
}

function toResult(emailState: ReviewerEmailState, confirmationSent: boolean) {
  return { emailState, confirmationSent };
}
