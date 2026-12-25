import { prisma } from "@workspace/db";

/**
 * The Reviewer a recorded Status change may be emailed to, or null when the
 * change is gone or their emails are off. A first filter only, so most changes
 * never reach the email job: the job reads all of it again at send time.
 */
export async function findStatusEmailRecipient(
  { statusChangeId }: { statusChangeId: string },
  db: typeof prisma = prisma,
) {
  const change = await db.feedbackStatusChange.findUnique({
    where: { id: statusChangeId },
    select: {
      feedback: {
        select: {
          reviewer: {
            select: {
              id: true,
              isActive: true,
              isDeveloper: true,
              emailConfirmedAt: true,
              emailUnsubscribedAt: true,
            },
          },
        },
      },
    },
  });
  const reviewer = change?.feedback.reviewer;
  if (
    !reviewer?.isActive ||
    reviewer.isDeveloper ||
    !reviewer.emailConfirmedAt ||
    reviewer.emailUnsubscribedAt
  ) {
    return null;
  }
  return { reviewerId: reviewer.id };
}

export type FindStatusEmailRecipientOutput = Awaited<
  ReturnType<typeof findStatusEmailRecipient>
>;
