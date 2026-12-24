import { inngest } from "@/server/inngest";
import { sendPendingFeedbackCreatedEvents } from "./send-pending-feedback-created-events";

/**
 * A Feedback is announced in the background of its request, and a queue that
 * is down or unreachable at that moment would otherwise skip every Tracker,
 * Slack channel and webhook for it, with nobody told.
 */
export const resendFeedbackCreatedEvents = inngest.createFunction(
  {
    id: "resend-feedback-created-events",
    retries: 1,
    triggers: [{ cron: "TZ=UTC */5 * * * *" }],
  },
  async ({ step }) =>
    step.run("send-pending-events", () =>
      sendPendingFeedbackCreatedEvents(new Date()),
    ),
);
