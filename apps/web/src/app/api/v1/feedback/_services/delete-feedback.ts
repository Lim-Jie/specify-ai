import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { deleteWebhookEventSnapshots } from "@/app/_domains/webhooks/_services/delete-webhook-event-snapshots";
import { deleteAsset } from "@/server/storage/delete-asset";
import { prisma } from "@workspace/db";
import { rethrowAsDecided } from "../_helpers/feedback-decided-error";

type DeleteFeedbackInput = {
  feedbackId: string;
};

/**
 * Removes a Feedback the widget already resolved through `getEditableFeedback`.
 * The write checks `new` again, since the team may have decided since that read.
 */
export async function deleteFeedback({ feedbackId }: DeleteFeedbackInput) {
  const feedback = await prisma.$transaction(async (tx) => {
    await deleteWebhookEventSnapshots(
      { feedbackIds: [feedbackId] },
      { db: tx },
    );
    return tx.feedback
      .delete({
        where: { id: feedbackId, status: FeedbackStatusEnum.enum.new },
        include: { audioSegments: { select: { assetId: true } } },
      })
      .catch(rethrowAsDecided);
  });

  // The relations only null the references or drop the segment rows, so the
  // screenshots, Recording, audio segment and joined audio Assets and their
  // stored objects would outlive the Feedback. The transcript cascades.
  const assetIds = [
    feedback.screenshotId,
    feedback.screenshotAfterId,
    feedback.recordingId,
    ...feedback.audioSegments.map((segment) => segment.assetId),
    feedback.joinedAudioId,
  ];
  for (const assetId of assetIds) {
    if (assetId) await deleteAsset(assetId);
  }
}
