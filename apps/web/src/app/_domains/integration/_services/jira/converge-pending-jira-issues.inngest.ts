import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { jiraWebhooksRefreshRequestedEvent } from "@/server/inngest/events";
import { prismaStatusConvergence } from "../_prisma-status-convergence";
import { convergeTracker } from "../converge-tracker";
import { jiraTrackerAdapter } from "./_jira-tracker-adapter";
import { listFeedbackAwaitingJira } from "./list-feedback-awaiting-jira";

/**
 * Sends Jira the Statuses that changed while its connection was dead. Such an
 * Issue link stays pending, and a pending link takes no change from Jira
 * either, so the two would stay apart until someone changed the Status again.
 *
 * Its event is sent each time a connection is made again, and weekly.
 */
export const convergePendingJiraIssues = inngest.createFunction(
  {
    id: "converge-pending-jira-issues",
    retries: 2,
    concurrency: { key: "event.data.installationId", limit: 1 },
    triggers: [{ event: jiraWebhooksRefreshRequestedEvent }],
  },
  async ({ event, step }) => {
    const { installationId } = event.data;
    const feedbackIds = await step.run("list-pending", () =>
      listFeedbackAwaitingJira(installationId),
    );

    let failed = 0;
    for (const feedbackId of feedbackIds) {
      try {
        await step.run(`converge-${feedbackId}`, () =>
          convergeTracker(
            { feedbackId },
            jiraTrackerAdapter(prisma),
            prismaStatusConvergence(prisma, { awaitEvents: true }),
          ),
        );
      } catch (error) {
        // One issue Jira refuses must not hold back the others.
        failed += 1;
        console.error(`[jira] could not converge ${feedbackId}`, error);
      }
    }

    return { pending: feedbackIds.length, failed };
  },
);
