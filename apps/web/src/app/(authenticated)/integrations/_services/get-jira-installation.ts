import { isJiraTokenReadable } from "@/app/_domains/integration/_services/jira/token-crypto";
import { receivesJiraWebhooks } from "@/app/_domains/integration/_services/jira/webhook-registration";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

export async function getJiraInstallation(
  { headers, userId }: { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });

  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }

  // The denial reads the loaded membership, so it belongs here rather than at
  // the transport edge. Any member may read the installation.
  const membership = await db.member.findFirst({
    where: {
      organizationId: activeOrganization.id,
      userId,
    },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const installation = await db.jiraInstallation.findUnique({
    where: { organizationId: activeOrganization.id },
    include: {
      installedBy: { include: { user: { select: { name: true } } } },
      _count: { select: { projectLinks: true } },
    },
  });

  if (!installation) return null;

  const canConnect = ["owner", "admin"].includes(membership.role);
  return {
    id: installation.id,
    cloudId: installation.cloudId,
    siteUrl: installation.siteUrl,
    siteName: installation.siteName,
    healthState: installation.healthState,
    connectionMethod: installation.connectionMethod,
    // Only for those who could paste its next token.
    accountEmail: canConnect ? installation.accountEmail : null,
    // False once the encryption key of the server has changed.
    isTokenReadable: isJiraTokenReadable(installation.accessToken),
    receivesWebhooks: receivesJiraWebhooks(installation),
    linkedProjectCount: installation._count.projectLinks,
    installedByName: installation.installedBy?.user.name ?? null,
    createdAt: installation.createdAt,
  };
}

export type GetJiraInstallationOutput = Awaited<
  ReturnType<typeof getJiraInstallation>
>;
