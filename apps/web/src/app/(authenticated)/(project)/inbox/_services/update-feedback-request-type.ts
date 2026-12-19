import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateFeedbackRequestTypeInput } from "./update-feedback-request-type.schema";

export async function updateFeedbackRequestType(
  {
    feedbackId,
    requestType,
    userId,
  }: UpdateFeedbackRequestTypeInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    include: { project: { select: { organizationId: true } } },
  });

  if (!feedback) {
    throw new NotFoundError("Feedback not found.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: feedback.project.organizationId, userId },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  await db.feedback.update({
    where: { id: feedbackId },
    data: { requestType },
  });

  return { id: feedbackId };
}
