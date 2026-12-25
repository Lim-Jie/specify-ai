import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/**
 * Answers the Feedback when the User is a Member of its Organization, the
 * dashboard's whole access rule for one Feedback. Throws otherwise.
 */
export async function requireMemberFeedback(
  { feedbackId, userId }: { feedbackId: string; userId: string },
  db: typeof prisma = prisma,
) {
  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    select: { id: true, project: { select: { organizationId: true } } },
  });

  if (!feedback) {
    throw new NotFoundError("Feedback not found.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: feedback.project.organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  return { id: feedback.id };
}
