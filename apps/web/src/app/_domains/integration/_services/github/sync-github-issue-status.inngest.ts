import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { githubWebhookIssuesEvent } from "@/server/inngest/events";
import { syncObservedIssueState } from "../sync-observed-issue-state";
import { gitHubTrackerAdapter } from "./_github-tracker-adapter";
import { updateRenamedRepo } from "./update-renamed-repo";

export const syncGitHubIssueStatus = inngest.createFunction(
  {
    id: "sync-github-issue-status",
    retries: 3,
    concurrency: {
      key: "event.data.repoFullName + ':' + event.data.issueNumber",
      limit: 1,
    },
    triggers: [{ event: githubWebhookIssuesEvent }],
  },
  async ({ event, step }) => {
    const { action, issueNumber, repo, repoFullName } = event.data;

    if (repo) await updateRenamedRepo({ repo, repoFullName });

    return syncObservedIssueState(
      {
        reference: { tracker: "github", repo, repoFullName, issueNumber },
        deleted: action === "deleted",
      },
      gitHubTrackerAdapter(prisma),
      step,
    );
  },
);
