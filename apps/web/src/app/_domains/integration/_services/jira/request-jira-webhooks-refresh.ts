import { inngest } from "@/server/inngest";
import {
  buildEvent,
  jiraWebhooksRefreshRequestedEvent,
} from "@/server/inngest/events";

/**
 * Asks for what a new connection owes its linked projects: their webhooks
 * renewed, and the Statuses that waited sent to Jira. Never throws: the
 * connection is saved by then, and the weekly run asks again.
 */
export async function requestJiraWebhooksRefresh(installationId: string) {
  await inngest
    .send(buildEvent(jiraWebhooksRefreshRequestedEvent, { installationId }))
    .catch((error: unknown) => {
      console.error(
        `[jira] jira/webhooks.refresh-requested not sent for ${installationId}:`,
        error,
      );
    });
}
