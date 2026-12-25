import { prisma } from "@workspace/db";

import {
  hashEmail,
  readStatusEmailToken,
} from "../_helpers/status-email-token";

/**
 * Stops the status emails of the address an unsubscribe link names. Repeating
 * it changes nothing. A link for an address the Reviewer no longer has stops
 * nothing: that address already receives nothing.
 */
export async function unsubscribeReviewerEmail(
  { token }: { token: string },
  db: typeof prisma = prisma,
) {
  const target = readStatusEmailToken(token, "unsubscribe");
  if (!target) return { unsubscribed: false } as const;

  const reviewer = await db.reviewer.findUnique({
    where: { id: target.reviewerId },
    select: { email: true, emailUnsubscribedAt: true },
  });
  if (!reviewer?.email || hashEmail(reviewer.email) !== target.emailHash) {
    return { unsubscribed: false } as const;
  }
  if (reviewer.emailUnsubscribedAt) return { unsubscribed: true } as const;

  await db.reviewer.updateMany({
    where: { id: target.reviewerId, email: reviewer.email },
    data: { emailUnsubscribedAt: new Date() },
  });
  return { unsubscribed: true } as const;
}
