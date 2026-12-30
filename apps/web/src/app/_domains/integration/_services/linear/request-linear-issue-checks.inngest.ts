import { inngest } from "@/server/inngest";
import {
  buildEvent,
  linearIssuesCheckRequestedEvent,
} from "@/server/inngest/events";
import { listLinearInstallationsToCheck } from "./list-linear-installations-to-check";

// Every linked Issue is read this often, which is how a deleted one is found.
const EVERY_ISSUE_MINUTES = 10;

/**
 * Looks for changes made in Linear where its webhooks do not reach. This run
 * only fans out, so one slow or broken connection never holds up the others.
 */
export const requestLinearIssueChecks = inngest.createFunction(
  {
    id: "request-linear-issue-checks",
    // The next run is a minute away.
    retries: 0,
    triggers: [{ cron: "* * * * *" }],
  },
  async () => {
    const now = new Date();
    const installations = await listLinearInstallationsToCheck({ now });
    if (installations.length === 0) return { requested: 0 };

    const everyIssue = now.getUTCMinutes() % EVERY_ISSUE_MINUTES === 0;
    await inngest.send(
      installations.map(({ id }) =>
        buildEvent(linearIssuesCheckRequestedEvent, {
          installationId: id,
          everyIssue,
        }),
      ),
    );

    return { requested: installations.length, everyIssue };
  },
);
