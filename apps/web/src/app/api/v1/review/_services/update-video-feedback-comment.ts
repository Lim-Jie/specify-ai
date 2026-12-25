import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { prisma } from "@workspace/db";
import {
  reviewFeedbackSelect,
  toReviewFeedbackItem,
} from "../_helpers/to-review-feedback-item";

type UpdateVideoFeedbackCommentInput = {
  feedbackId: string;
  comment: string;
};

/**
 * Rewrites the comment of a Feedback the route already resolved through
 * `findOwnNewVideoFeedback`. The write checks `new` again, since the team may
 * have decided since that read.
 */
export async function updateVideoFeedbackComment({
  feedbackId,
  comment,
}: UpdateVideoFeedbackCommentInput) {
  const { screenshot, ...row } = await prisma.feedback.update({
    where: { id: feedbackId, status: FeedbackStatusEnum.enum.new },
    data: { comment },
    select: reviewFeedbackSelect,
  });

  return toReviewFeedbackItem(
    row,
    screenshot ? await getSignedAssetUrl(screenshot) : null,
  );
}

export type UpdateVideoFeedbackCommentOutput = Awaited<
  ReturnType<typeof updateVideoFeedbackComment>
>;
