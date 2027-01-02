import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { linearWebhookIssueEvent } from "@/server/inngest/events";
import { syncObservedIssueState } from "../sync-observed-issue-state";
import { linearTrackerAdapter } from "./_linear-tracker-adapter";

export const syncLinearIssueStatus = inngest.createFunction(
  {
    id: "sync-linear-issue-status",
    retries: 3,
    concurrency: { key: "event.data.issue.id", limit: 1 },
    triggers: [{ event: linearWebhookIssueEvent }],
  },
  async ({ event, step }) => {
    const { action, installationId, issue } = event.data;
    if (!issue) return { skipped: "no_issue_data" };

    return syncObservedIssueState(
      {
        reference: { tracker: "linear", issueId: issue.id, installationId },
        deleted: action === "remove",
      },
      linearTrackerAdapter(prisma),
      step,
    );
  },
);
