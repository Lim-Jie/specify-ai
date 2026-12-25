import {
  FEEDBACK_TITLE_TRANSCRIPT_SELECT,
  formatTicketId,
  getFeedbackTitle,
  readTitleFirstSentence,
} from "@/app/_domains/feedback";
import { mailer } from "@/lib/mailer/client";
import { NO_REPLY_EMAIL } from "@/lib/mailer/constants";
import {
  FeedbackStatusUpdateEmail,
  type FeedbackStatusUpdateEmailProps,
} from "@/lib/mailer/templates/feedback-status-update";
import type { Mailer } from "@/lib/mailer/types";
import { render } from "@react-email/components";
import { prisma } from "@workspace/db";
import { createElement } from "react";

import { pickFeedbackLink } from "../_helpers/pick-feedback-link";
import { planStatusEmail } from "../_helpers/plan-status-email";
import {
  buildStatusEmailSubject,
  getClientStatusCopy,
  MAX_ITEM_TITLE_LENGTH,
  toSingleLine,
} from "../_helpers/status-email-copy";
import { buildUnsubscribeLinks } from "../_helpers/status-email-links";

/** A change older than this is no longer news: it is dropped, never sent. */
export const STATUS_EMAIL_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Tells one Reviewer what happened to the Feedback they gave since their last
 * status email: one email, for one Reviewer of one Project, with each item's
 * latest Status.
 *
 * The pending changes are claimed before anything else, so a change is in one
 * email at most, even when two runs overlap. A Reviewer who may not be emailed
 * (revoked, no confirmed address, a developer, unsubscribed) is read at send
 * time, and their changes are claimed and dropped: confirming later does not
 * send old news. A failed send keeps the claim: the provider may have taken
 * the message before failing, and a second email is worse than a missed one.
 */
export async function sendStatusChangeEmail(
  { reviewerId }: { reviewerId: string },
  db: typeof prisma = prisma,
  mail: Mailer = mailer,
  now: Date = new Date(),
) {
  const pending = await db.feedbackStatusChange.findMany({
    where: {
      emailHandledAt: null,
      createdAt: { gte: new Date(now.getTime() - STATUS_EMAIL_MAX_AGE_MS) },
      feedback: { reviewerId },
    },
    select: { id: true },
  });
  if (pending.length === 0) {
    return { sent: false, reason: "nothing_pending" } as const;
  }

  const claimed = await db.feedbackStatusChange.updateManyAndReturn({
    where: { id: { in: pending.map(({ id }) => id) }, emailHandledAt: null },
    data: { emailHandledAt: now },
    select: {
      id: true,
      feedbackId: true,
      previousStatus: true,
      newStatus: true,
      createdAt: true,
      actorUser: { select: { email: true } },
    },
  });
  if (claimed.length === 0) {
    return { sent: false, reason: "already_claimed" } as const;
  }

  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    select: {
      id: true,
      projectId: true,
      isActive: true,
      isDeveloper: true,
      email: true,
      emailConfirmedAt: true,
      emailUnsubscribedAt: true,
      project: { select: { name: true, siteUrl: true, ticketPrefix: true } },
    },
  });
  const skipped = readSkipReason(reviewer);
  if (skipped || !reviewer?.email) {
    return { sent: false, reason: skipped ?? "no_email" } as const;
  }

  // Scoped to the Reviewer's own Project as well as to the Reviewer, so one
  // email never mixes Projects.
  const feedback = await db.feedback.findMany({
    where: {
      id: { in: [...new Set(claimed.map((change) => change.feedbackId))] },
      reviewerId: reviewer.id,
      projectId: reviewer.projectId,
    },
    select: {
      id: true,
      ticketNumber: true,
      status: true,
      comment: true,
      pageUrl: true,
      recordingDurationMs: true,
      transcript: { select: FEEDBACK_TITLE_TRANSCRIPT_SELECT },
    },
  });
  const feedbackById = new Map(feedback.map((item) => [item.id, item]));

  // A change from before the address was confirmed is not sent: confirming
  // starts the emails from then on.
  const confirmedAt = reviewer.emailConfirmedAt?.getTime() ?? Infinity;
  const planned = planStatusEmail({
    changes: claimed
      .filter(
        (change) =>
          feedbackById.has(change.feedbackId) &&
          change.createdAt.getTime() >= confirmedAt,
      )
      .map((change) => ({
        feedbackId: change.feedbackId,
        previousStatus: change.previousStatus,
        newStatus: change.newStatus,
        createdAt: change.createdAt,
        actorEmail: change.actorUser?.email ?? null,
      })),
    currentStatuses: new Map(feedback.map((item) => [item.id, item.status])),
    recipientEmail: reviewer.email,
  });
  if (planned.length === 0) {
    return { sent: false, reason: "no_news" } as const;
  }

  const items = planned.flatMap(({ feedbackId, status }) => {
    const item = feedbackById.get(feedbackId);
    if (!item) return [];
    const copy = getClientStatusCopy(status);
    return [
      {
        ticketId: formatTicketId(
          reviewer.project.ticketPrefix,
          item.ticketNumber,
        ),
        title: toSingleLine(
          getFeedbackTitle({
            comment: item.comment,
            recordingDurationMs: item.recordingDurationMs,
            firstSentence: readTitleFirstSentence(item.transcript),
          }),
          MAX_ITEM_TITLE_LENGTH,
        ),
        statusLabel: copy.label,
        statusSentence: copy.sentence,
        link: pickFeedbackLink({
          pageUrl: item.pageUrl,
          siteUrl: reviewer.project.siteUrl,
        }),
      },
    ];
  });

  const unsubscribe = buildUnsubscribeLinks({
    reviewerId: reviewer.id,
    email: reviewer.email,
  });
  const body = await render(
    createElement<FeedbackStatusUpdateEmailProps>(FeedbackStatusUpdateEmail, {
      projectName: toSingleLine(reviewer.project.name, 60),
      items,
      unsubscribeLink: unsubscribe.page,
    }),
  );

  try {
    await mail.emails.send({
      from: NO_REPLY_EMAIL,
      to: reviewer.email,
      subject: buildStatusEmailSubject(reviewer.project.name),
      body,
      headers: {
        "List-Unsubscribe": `<${unsubscribe.oneClick}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
  } catch {
    // The provider's message can carry the address, so it is not passed on.
    console.error(
      `[status-email] status email not sent to Reviewer ${reviewer.id}`,
    );
    return { sent: false, reason: "send_failed" } as const;
  }

  // The result is stored by the job runner: it names counts, never the address.
  return { sent: true, items: items.length } as const;
}

function readSkipReason(
  reviewer: {
    isActive: boolean;
    isDeveloper: boolean;
    email: string | null;
    emailConfirmedAt: Date | null;
    emailUnsubscribedAt: Date | null;
  } | null,
) {
  if (!reviewer) return "reviewer_deleted";
  if (!reviewer.isActive) return "reviewer_revoked";
  if (reviewer.isDeveloper) return "developer";
  if (!reviewer.email) return "no_email";
  if (!reviewer.emailConfirmedAt) return "email_unconfirmed";
  if (reviewer.emailUnsubscribedAt) return "unsubscribed";
  return null;
}

export type SendStatusChangeEmailOutput = Awaited<
  ReturnType<typeof sendStatusChangeEmail>
>;
