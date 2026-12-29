import { inngest } from "@/server/inngest";
import { linearIssuesCheckRequestedEvent } from "@/server/inngest/events";
import { syncLinearChanges } from "./sync-linear-changes";

export const checkLinearIssues = inngest.createFunction(
  {
    id: "check-linear-issues",
    // The next look goes on from where this one stopped, so none is repeated
    // and none waits behind a slow one.
    retries: 0,
    singleton: { key: "event.data.installationId", mode: "skip" },
    triggers: [{ event: linearIssuesCheckRequestedEvent }],
  },
  async ({ event }) => syncLinearChanges(event.data),
);
