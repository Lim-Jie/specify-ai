import { prisma } from "@workspace/db";
import { receivesJiraWebhooks } from "./webhook-registration";

/**
 * The connections whose mirrored issues are read on a schedule, because Jira
 * cannot tell this server about them. A hosted server that gets webhooks for
 * its OAuth connections reads none of those.
 */
export async function listJiraInstallationsToCheck(
  now: Date,
  db: typeof prisma = prisma,
) {
  const installations = await db.jiraInstallation.findMany({
    where: {
      healthState: "connected",
      projectLinks: { some: { feedbackIssueLinks: { some: {} } } },
      OR: [{ nextIssueCheckAt: null }, { nextIssueCheckAt: { lte: now } }],
    },
    select: { id: true, connectionMethod: true },
  });

  return installations
    .filter((installation) => !receivesJiraWebhooks(installation))
    .map(({ id }) => id);
}

export type ListJiraInstallationsToCheckOutput = Awaited<
  ReturnType<typeof listJiraInstallationsToCheck>
>;
