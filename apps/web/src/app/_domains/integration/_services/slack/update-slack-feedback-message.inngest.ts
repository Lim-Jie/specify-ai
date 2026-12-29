import { inngest } from "@/server/inngest";
import { feedbackStatusChangedEvent } from "@/server/inngest/events";
import { rethrowSlackRateLimitAsRetryAfter } from "../../_helpers/slack/rethrow-slack-error";
import { findSlackFeedback } from "./find-slack-feedback";
import { syncSlackFeedbackMessage } from "./sync-slack-feedback-message";

export const updateSlackFeedbackMessage = inngest.createFunction(
  {
    id: "update-slack-feedback-message",
    retries: 3,
    concurrency: { key: "event.data.feedbackId", limit: 1 },
    triggers: [{ event: feedbackStatusChangedEvent }],
  },
  async ({ event }) => {
    const { feedbackId, newStatus, actor } = event.data;

    const feedback = await findSlackFeedback(feedbackId);
    if (!feedback) return { skipped: "feedback_not_found" };

    // No-op when the feedback was never posted to Slack.
    if (!feedback.slackMessage) return { skipped: "no_slack_message" };

    return syncSlackFeedbackMessage({
      feedback,
      status: newStatus,
      // The badge only distinguishes automated resolutions from human ones;
      // "user" and "tracker" both map to a human-driven change.
      actor: actor === "agent" ? "agent" : "human",
    }).catch(rethrowSlackRateLimitAsRetryAfter);
  },
);
