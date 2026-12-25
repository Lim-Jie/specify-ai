import { inngest } from "@/server/inngest";
import {
  buildEvent,
  feedbackStatusChangedEvent,
  statusEmailRequestedEvent,
} from "@/server/inngest/events";

import { findStatusEmailRecipient } from "./find-status-email-recipient";

/**
 * Turns a recorded Status change into a request for its Reviewer's status
 * email. A User's no-op, and an event from before the record existed, carry
 * no change and ask for nothing. A lost event is caught by the sweep.
 */
export const requestStatusChangeEmail = inngest.createFunction(
  {
    id: "request-status-change-email",
    retries: 3,
    triggers: [{ event: feedbackStatusChangedEvent }],
  },
  async ({ event, step }) => {
    const { statusChangeId } = event.data;
    if (!statusChangeId) return { skipped: "no_status_change" };

    const recipient = await step.run("find-recipient", () =>
      findStatusEmailRecipient({ statusChangeId }),
    );
    if (!recipient) return { skipped: "no_recipient" };

    await step.sendEvent(
      "request-email",
      buildEvent(statusEmailRequestedEvent, recipient),
    );
    return { requested: true };
  },
);
