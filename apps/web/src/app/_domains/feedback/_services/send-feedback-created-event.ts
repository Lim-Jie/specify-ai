import { inngest } from "@/server/inngest";
import type { FeedbackCreatedEventData } from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import { buildFeedbackCreatedEvent } from "../_helpers/build-feedback-created-event";

/**
 * Announces a recorded Feedback to the Integrations, then clears its
 * `createdEventPendingSince` mark. Never rejects, so a caller can leave it
 * running without holding up its answer: a failed send leaves the mark, and
 * `resend-feedback-created-events` sends the event again.
 */
export async function sendFeedbackCreatedEvent(
  data: FeedbackCreatedEventData,
  db: typeof prisma = prisma,
) {
  try {
    await inngest.send(buildFeedbackCreatedEvent(data));
    await db.feedback.updateMany({
      where: { id: data.feedbackId },
      data: { createdEventPendingSince: null },
    });
  } catch (error) {
    console.error(
      `[feedback] feedback/created for ${data.feedbackId} is not confirmed sent; it is sent again within minutes:`,
      error,
    );
  }
}
