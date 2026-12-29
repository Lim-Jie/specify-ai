import { inngest } from "@/server/inngest";
import { listJiraInstallationsToCheck } from "./list-jira-installations-to-check";
import { syncJiraIssueChanges } from "./sync-jira-issue-changes";

/**
 * Brings changes made in Jira to a server Jira cannot reach: it asks every two
 * minutes instead of being told. One request reads up to a thousand issues, so
 * a site with a few projects costs one request each time.
 */
export const checkJiraIssues = inngest.createFunction(
  {
    id: "check-jira-issues",
    // The next run is two minutes away.
    retries: 0,
    concurrency: { limit: 1 },
    triggers: [{ cron: "TZ=UTC */2 * * * *" }],
  },
  async ({ step }) => {
    const installationIds = await step.run("list-installations", () =>
      listJiraInstallationsToCheck(new Date()),
    );

    // One step each, so a slow site takes nothing from the next one's time.
    for (const installationId of installationIds) {
      await step.run(`check-${installationId}`, () =>
        syncJiraIssueChanges(installationId),
      );
    }

    return { checked: installationIds.length };
  },
);
