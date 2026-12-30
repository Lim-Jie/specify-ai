import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { inngest } from "@/server/inngest";
import { feedbackCreatedEvent } from "@/server/inngest/events";
import { findAwaitedFeedback } from "../../_helpers/find-awaited-feedback";
import { rethrowSlackRateLimitAsRetryAfter } from "../../_helpers/slack/rethrow-slack-error";
import { findSlackFeedback } from "./find-slack-feedback";
import { syncSlackFeedbackMessage } from "./sync-slack-feedback-message";

export const notifySlackFeedbackCreated = inngest.createFunction(
  {
    id: "notify-slack-feedback-created",
    retries: 3,
    concurrency: { key: "event.data.feedbackId", limit: 1 },
    triggers: [{ event: feedbackCreatedEvent }],
  },
  async ({ event, step }) => {
    const { feedbackId } = event.data;

    const found = await findSlackFeedback(feedbackId);
    if (!found) return { skipped: "feedback_not_found" };
    if (!found.project.slackLink) return { skipped: "no_slack_link" };

    const feedback = await findAwaitedFeedback({
      event,
      step,
      feedback: found,
      readFeedback: () => findSlackFeedback(feedbackId),
    });
    if (!feedback) return { skipped: "feedback_not_found" };

    // Idempotency: never post twice for the same feedback.
    if (feedback.slackMessage) {
      return { skipped: "slack_message_already_exists" };
    }

    return syncSlackFeedbackMessage({
      feedback,
      // The Status may have changed while the message waited for its picture:
      // that change found no message to update.
      status: FeedbackStatusEnum.parse(feedback.status),
      actor: "human",
    }).catch(rethrowSlackRateLimitAsRetryAfter);
  },
);
