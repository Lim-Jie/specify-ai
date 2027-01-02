import { NotFoundError } from "@/server/errors/domain-errors";
import { deleteWebhookEventSnapshots } from "@/app/_domains/webhooks/_services/delete-webhook-event-snapshots";
import { deleteAsset } from "@/server/storage/delete-asset";
import { prisma } from "@workspace/db";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { DeleteFeedbackInput } from "./delete-feedback.schema";

/**
 * Deletes one Feedback for good, whatever its Status, for a Member of its
 * Organization. Everything it owns goes with it. The issues it has in a Tracker
 * and the conversation it came from stay.
 */
export async function deleteFeedback(
  { feedbackId, userId }: DeleteFeedbackInput & { userId: string },
  db: typeof prisma = prisma,
  deleteSnapshots: typeof deleteWebhookEventSnapshots = deleteWebhookEventSnapshots,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);

  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      screenshotId: true,
      screenshotAfterId: true,
      recordingId: true,
      joinedAudioId: true,
      audioSegments: { select: { assetId: true } },
    },
  });

  if (!feedback) {
    throw new NotFoundError("Feedback not found.");
  }

  const assetIds = [
    feedback.screenshotId,
    feedback.screenshotAfterId,
    feedback.recordingId,
    ...feedback.audioSegments.map((segment) => segment.assetId),
    feedback.joinedAudioId,
  ];

  await db.$transaction(async (tx) => {
    await deleteSnapshots({ feedbackIds: [feedbackId] }, { db: tx });
    await tx.feedback.delete({ where: { id: feedbackId } });
  });

  // Last, so a Feedback whose deletion fails keeps its files.
  for (const assetId of assetIds) {
    if (assetId) await deleteAsset(assetId);
  }

  return { id: feedbackId };
}
