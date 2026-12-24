import { prisma } from "@workspace/db";

/**
 * The per-installation token in a Jira webhook URL names the Installation a
 * delivery is for, and is the first half of its authentication; the bearer JWT
 * Atlassian signs with the client secret is the second. Finding the
 * Installation is therefore part of authenticating, which is why it stays a
 * read the route calls itself rather than part of the orchestration service: a
 * token that matches nothing is a 401 and never reaches the handler.
 */
export async function findJiraInstallationByWebhookToken(token: string) {
  return prisma.jiraInstallation.findUnique({
    where: { webhookToken: token },
    select: { id: true, cloudId: true },
  });
}

export type FindJiraInstallationByWebhookTokenOutput = Awaited<
  ReturnType<typeof findJiraInstallationByWebhookToken>
>;
