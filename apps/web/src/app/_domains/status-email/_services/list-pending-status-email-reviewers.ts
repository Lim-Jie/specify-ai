import { prisma } from "@workspace/db";

import { STATUS_EMAIL_MAX_AGE_MS } from "./send-status-change-email";

/** A change whose email is this late was missed: its event never ran. */
const MISSED_AFTER_MS = 30 * 60 * 1000;

/**
 * The Reviewers with a recorded Status change that no email job took, though
 * it is old enough that one should have: the event was lost, for example while
 * the job queue was down. The sweep asks for their email again.
 */
export async function listPendingStatusEmailReviewers(
  db: typeof prisma = prisma,
  now: Date = new Date(),
) {
  const rows = await db.feedbackStatusChange.findMany({
    where: {
      emailHandledAt: null,
      createdAt: {
        gte: new Date(now.getTime() - STATUS_EMAIL_MAX_AGE_MS),
        lte: new Date(now.getTime() - MISSED_AFTER_MS),
      },
      feedback: {
        reviewer: {
          isActive: true,
          isDeveloper: false,
          emailConfirmedAt: { not: null },
          emailUnsubscribedAt: null,
        },
      },
    },
    select: { feedback: { select: { reviewerId: true } } },
    distinct: ["feedbackId"],
    take: 1000,
  });
  return [...new Set(rows.map((row) => row.feedback.reviewerId))];
}

export type ListPendingStatusEmailReviewersOutput = Awaited<
  ReturnType<typeof listPendingStatusEmailReviewers>
>;
