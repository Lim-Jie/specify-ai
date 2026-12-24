import { inngest } from "@/server/inngest";
import { prisma } from "@workspace/db";
import { buildFeedbackCreatedEvent } from "../_helpers/build-feedback-created-event";

// The first send retries for a few seconds; a mark older than this means it
// failed, or that the Feedback's request ended before the send did.
const PENDING_GRACE_MS = 2 * 60_000;

// A larger backlog drains over the following runs.
const BATCH_SIZE = 100;

/**
 * Sends `feedback/created` again for each Feedback whose first send is not
 * confirmed, oldest first, and clears their marks. A Recording the Widget
 * declared is not waited for again: by now it is attached or not coming.
 */
export async function sendPendingFeedbackCreatedEvents(
  now: Date,
  db: typeof prisma = prisma,
) {
  const feedbacks = await db.feedback.findMany({
    where: {
      createdEventPendingSince: {
        lte: new Date(now.getTime() - PENDING_GRACE_MS),
      },
    },
    select: { id: true, recordingForm: true },
    orderBy: { createdEventPendingSince: "asc" },
    take: BATCH_SIZE,
  });

  if (feedbacks.length === 0) return { sent: 0 };

  await inngest.send(
    feedbacks.map((feedback) =>
      buildFeedbackCreatedEvent({
        feedbackId: feedback.id,
        // A narrated Recording is stored with its Feedback, so the form says
        // whether its audio is still to be prepared.
        ...(feedback.recordingForm === "narrated" && {
          narratedRecording: true,
        }),
      }),
    ),
  );

  await db.feedback.updateMany({
    where: { id: { in: feedbacks.map((feedback) => feedback.id) } },
    data: { createdEventPendingSince: null },
  });

  return { sent: feedbacks.length };
}
