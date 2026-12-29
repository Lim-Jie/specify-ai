import { inngest } from "@/server/inngest";
import {
  buildEvent,
  jiraWebhooksRefreshRequestedEvent,
} from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import { JIRA_API_TOKEN_SCOPES } from "./jira-api-token-client";
import { encryptToken } from "./token-crypto";

type JiraApiTokenConnection = {
  organizationId: string;
  installedById: string;
  site: { cloudId: string; host: string; name: string };
  accountEmail: string;
  apiToken: string;
};

/**
 * Records the Installation of an Organization that pasted an API token, or
 * replaces the credentials of the one it has. Project links survive, so syncing
 * resumes as it was. The token must have been accepted by Atlassian first.
 */
export async function upsertJiraApiTokenInstallation(
  {
    organizationId,
    installedById,
    site,
    accountEmail,
    apiToken,
  }: JiraApiTokenConnection,
  db: typeof prisma = prisma,
) {
  const recorded = await db.jiraInstallation.findMany({
    where: { OR: [{ cloudId: site.cloudId }, { organizationId }] },
    select: {
      organizationId: true,
      cloudId: true,
      siteUrl: true,
      connectionMethod: true,
      _count: { select: { projectLinks: true } },
    },
  });

  if (recorded.some((row) => row.organizationId !== organizationId)) {
    return { status: "taken" } as const;
  }

  const [own] = recorded;
  // The links name projects and issues by the ids of the connected site, which
  // mean something else on another one.
  if (own && own.cloudId !== site.cloudId && own._count.projectLinks > 0) {
    return { status: "other_site", siteUrl: own.siteUrl } as const;
  }

  const columns = {
    connectionMethod: "api_token",
    accountEmail,
    cloudId: site.cloudId,
    siteUrl: `https://${site.host}`,
    siteName: site.name,
    accessToken: encryptToken(apiToken),
    refreshToken: null,
    tokenScope: JIRA_API_TOKEN_SCOPES.join(" "),
    tokenExpiresAt: null,
    healthState: "connected",
    reconnectNotifiedAt: null,
    nextIssueCheckAt: null,
    installedById,
  };

  const installation = await db.jiraInstallation.upsert({
    where: { organizationId },
    create: { organizationId, ...columns },
    update: {
      ...columns,
      ...(own?.connectionMethod !== "api_token" && leaveOAuthBehind()),
    },
    select: { id: true },
  });

  // No webhooks to renew here: Jira is sent what changed while it was away.
  await inngest.send(
    buildEvent(jiraWebhooksRefreshRequestedEvent, {
      installationId: installation.id,
    }),
  );
  return { status: "connected" } as const;
}

/**
 * A token cannot renew or delete the webhooks an OAuth connection registered,
 * so they are forgotten and lapse at Jira within 30 days. The scheduled check
 * takes over from now, without going back over older differences.
 */
function leaveOAuthBehind() {
  return {
    issueChangesSince: new Date(),
    projectLinks: {
      updateMany: [
        {
          where: {},
          data: { webhookRegistrationId: null, webhookExpiresAt: null },
        },
        {
          where: { linkHealthIssue: "webhook_refresh_failed" },
          data: { linkHealthIssue: null },
        },
      ],
    },
  };
}
