import { inngest } from "@/server/inngest";
import { statusEmailRequestedEvent } from "@/server/inngest/events";

import { sendStatusChangeEmail } from "./send-status-change-email";

/**
 * Sends a Reviewer's status email once their changes have settled: every
 * request in a five-minute window becomes one run, so a burst of moves on the
 * board is one email with each item's latest Status. A steady stream still
 * sends within half an hour.
 */
export const notifyStatusChange = inngest.createFunction(
  {
    id: "notify-status-change",
    retries: 3,
    debounce: {
      key: "event.data.reviewerId",
      period: "5m",
      timeout: "30m",
    },
    triggers: [{ event: statusEmailRequestedEvent }],
  },
  async ({ event, step }) =>
    step.run("send-email", () =>
      sendStatusChangeEmail({ reviewerId: event.data.reviewerId }),
    ),
);
