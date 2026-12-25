import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { deleteWebhookEventSnapshots } from "@/app/_domains/webhooks/_services/delete-webhook-event-snapshots";
import { deleteAsset } from "@/server/storage/delete-asset";
import { prisma } from "@workspace/db";

/**
 * Removes a Feedback the route already resolved through
 * `findOwnNewVideoFeedback`. Unlike the dashboard, which deletes archived
 * Feedback only, this is a Reviewer withdrawing their own new Feedback.
 */
export async function deleteVideoFeedback({
  feedbackId,
}: {
  feedbackId: string;
}) {
  const feedback = await prisma.$transaction(async (tx) => {
    await deleteWebhookEventSnapshots(
      { feedbackIds: [feedbackId] },
      { db: tx },
    );
    return tx.feedback.delete({
      where: { id: feedbackId, status: FeedbackStatusEnum.enum.new },
      select: { screenshotId: true, screenshotAfterId: true },
    });
  });

  // The relations only null the references, so the Screenshot Assets and their
  // stored objects would outlive the Feedback.
  for (const assetId of [feedback.screenshotId, feedback.screenshotAfterId]) {
    if (assetId) await deleteAsset(assetId);
  }
}
