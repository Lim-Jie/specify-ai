import { inngest } from "@/server/inngest";
import { buildEvent, statusEmailRequestedEvent } from "@/server/inngest/events";

import { listPendingStatusEmailReviewers } from "./list-pending-status-email-reviewers";

/**
 * The `feedback/status-changed` event is sent in the background of the
 * change, and lost when the queue is down. The change itself is recorded, so
 * this sweep asks again for the email of every change no job took.
 */
export const requestPendingStatusEmails = inngest.createFunction(
  {
    id: "request-pending-status-emails",
    retries: 1,
    triggers: [{ cron: "TZ=UTC */15 * * * *" }],
  },
  async ({ step }) => {
    const reviewerIds = await step.run("list-reviewers", () =>
      listPendingStatusEmailReviewers(),
    );
    if (reviewerIds.length === 0) return { requested: 0 };

    await step.sendEvent(
      "request-emails",
      reviewerIds.map((reviewerId) =>
        buildEvent(statusEmailRequestedEvent, { reviewerId }),
      ),
    );
    return { requested: reviewerIds.length };
  },
);
