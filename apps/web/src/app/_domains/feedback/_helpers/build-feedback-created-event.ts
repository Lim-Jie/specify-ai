import {
  buildEvent,
  feedbackCreatedEvent,
  type FeedbackCreatedEventData,
} from "@/server/inngest/events";

/**
 * The `feedback/created` event of one Feedback. Its id is the Feedback's, so
 * when a first send did arrive after all, the queue drops the second one
 * (within 24 hours) instead of creating every Issue and message twice.
 */
export function buildFeedbackCreatedEvent(data: FeedbackCreatedEventData) {
  return {
    ...buildEvent(feedbackCreatedEvent, data),
    id: `feedback-created-${data.feedbackId}`,
  };
}
