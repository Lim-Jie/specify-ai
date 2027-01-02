import { JiraNotConnectedError, JiraReauthRequiredError } from "./jira-errors";
import { isJiraUnauthorizedError } from "./jira-rest-client";
import { getJiraAuthorization, refuseJiraAccessToken } from "./token-access";
import {
  receivesJiraWebhooks,
  refreshProjectJiraWebhook,
  registerProjectJiraWebhook,
} from "./webhook-registration";
import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { jiraWebhooksRefreshRequestedEvent } from "@/server/inngest/events";

export const refreshJiraInstallationWebhooks = inngest.createFunction(
  {
    id: "refresh-jira-installation-webhooks",
    retries: 2,
    concurrency: { key: "event.data.installationId", limit: 1 },
    triggers: [{ event: jiraWebhooksRefreshRequestedEvent }],
  },
  async ({ event }) => {
    const { installationId } = event.data;
    if (!installationId) return { skipped: "no_installation_id" };

    const installation = await prisma.jiraInstallation.findUnique({
      where: { id: installationId },
      select: {
        id: true,
        cloudId: true,
        organizationId: true,
        healthState: true,
        connectionMethod: true,
        projectLinks: {
          select: {
            id: true,
            webhookRegistrationId: true,
            linkHealthIssue: true,
          },
        },
      },
    });

    if (!installation) return { skipped: "installation_not_found" };
    if (installation.healthState !== "connected") {
      return { skipped: "installation_unhealthy" };
    }
    if (!receivesJiraWebhooks(installation)) {
      return { skipped: "no_webhooks_for_connection" };
    }
    if (installation.projectLinks.length === 0) {
      return { skipped: "no_project_links" };
    }

    let authorization: string;
    try {
      authorization = await getJiraAuthorization(installation.organizationId);
    } catch (error) {
      // Both are terminal for this run and already surfaced: the token path flips
      // the installation and emits jira/oauth.revoked itself. Retrying would only
      // repeat a call that cannot succeed until a human reconnects.
      if (
        error instanceof JiraReauthRequiredError ||
        error instanceof JiraNotConnectedError
      ) {
        return { skipped: "reauthorization_required" };
      }
      throw error;
    }

    let refreshed = 0;
    const failedLinkIds: string[] = [];

    for (const link of installation.projectLinks) {
      const { webhookRegistrationId } = link;
      try {
        if (webhookRegistrationId) {
          await refreshProjectJiraWebhook(
            {
              id: link.id,
              webhookRegistrationId,
              linkHealthIssue: link.linkHealthIssue,
            },
            authorization,
            installation.cloudId,
          );
        } else {
          await registerProjectJiraWebhook(link.id);
        }
        refreshed += 1;
      } catch (error) {
        // A 401 mid-loop means the grant died between the token check and now.
        // Nothing else on this site can succeed, so report it once and stop
        // rather than flagging every remaining link with a misleading reason.
        const isRefused = isJiraUnauthorizedError(error);
        if (
          isRefused &&
          (await refuseJiraAccessToken(installation.id, authorization))
        ) {
          return { refreshed, revoked: true };
        }
        // Connected again since: the retry goes on with the new token.
        if (isRefused) throw error;

        // Anything else is specific to this link. Recorded on the link rather than
        // rethrown: one broken registration must not stop the others, and the
        // settings UI is where a user can act on it.
        await prisma.projectJiraLink.update({
          where: { id: link.id },
          data: { linkHealthIssue: "webhook_refresh_failed" },
        });
        failedLinkIds.push(link.id);
      }
    }

    return { refreshed, failed: failedLinkIds.length };
  },
);
