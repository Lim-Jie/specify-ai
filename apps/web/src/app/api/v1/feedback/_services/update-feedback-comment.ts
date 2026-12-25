import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { prisma } from "@workspace/db";
import { rethrowAsDecided } from "../_helpers/feedback-decided-error";

type UpdateFeedbackCommentInput = {
  feedbackId: string;
  comment: string;
};

/**
 * Rewrites the comment of a Feedback the widget already resolved through
 * `getEditableFeedback`. The write checks `new` again: the request's body can
 * arrive long after that read, and the team may have decided since.
 */
export async function updateFeedbackComment({
  feedbackId,
  comment,
}: UpdateFeedbackCommentInput) {
  const updated = await prisma.feedback
    .update({
      where: { id: feedbackId, status: FeedbackStatusEnum.enum.new },
      data: { comment },
    })
    .catch(rethrowAsDecided);

  return {
    id: updated.id,
    comment: updated.comment,
    updatedAt: updated.updatedAt,
  };
}

export type UpdateFeedbackCommentOutput = Awaited<
  ReturnType<typeof updateFeedbackComment>
>;
