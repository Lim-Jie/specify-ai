import { prisma } from "@workspace/db";

import {
  hashEmail,
  readStatusEmailToken,
} from "../_helpers/status-email-token";

/**
 * Confirms the address a confirmation link names. The link works only while
 * the Reviewer is active and still has that address, so a link for an address
 * the team replaced since confirms nothing. Confirming also clears an earlier
 * unsubscribe: it is the owner of the address asking for the emails again.
 */
export async function confirmReviewerEmail(
  { token }: { token: string },
  db: typeof prisma = prisma,
) {
  const target = readStatusEmailToken(token, "confirm");
  if (!target) return { confirmed: false } as const;

  const reviewer = await db.reviewer.findUnique({
    where: { id: target.reviewerId },
    select: {
      email: true,
      isActive: true,
      emailConfirmedAt: true,
      emailUnsubscribedAt: true,
    },
  });
  if (
    !reviewer?.isActive ||
    !reviewer.email ||
    hashEmail(reviewer.email) !== target.emailHash
  ) {
    return { confirmed: false } as const;
  }

  // A second click changes nothing: the emails started at the first one.
  if (reviewer.emailConfirmedAt && !reviewer.emailUnsubscribedAt) {
    return { confirmed: true } as const;
  }

  // Guarded on the address read, so a change made in between is not confirmed.
  const { count } = await db.reviewer.updateMany({
    where: { id: target.reviewerId, email: reviewer.email },
    data: { emailConfirmedAt: new Date(), emailUnsubscribedAt: null },
  });
  return { confirmed: count > 0 } as const;
}
