import { UNREADABLE_SLACK_TOKEN } from "@/app/_domains/integration/_helpers/slack/describe-slack-error";
import { isSlackTokenReadable } from "@/app/_domains/integration/_services/slack/token-crypto";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

export async function getSlackInstallation(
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

  const installation = await db.slackInstallation.findUnique({
    where: { organizationId: activeOrganization.id },
    include: {
      installedBy: { include: { user: { select: { name: true } } } },
      _count: { select: { projectLinks: true } },
    },
  });

  if (!installation) return null;

  // A token this server can no longer read is as lost as a refused one.
  const isTokenReadable = isSlackTokenReadable(installation.botToken);
  const healthIssue = isTokenReadable
    ? installation.healthIssue
    : UNREADABLE_SLACK_TOKEN;

  return {
    teamName: installation.slackTeamName,
    connectionMethod: installation.connectionMethod,
    needsReconnect:
      !isTokenReadable || installation.healthState === "reconnect_required",
    healthIssue,
    installedByName: installation.installedBy?.user.name ?? null,
    createdAt: installation.createdAt,
    linkedProjects: installation._count.projectLinks,
    canManage: ["owner", "admin"].includes(membership.role),
  };
}

export type GetSlackInstallationOutput = Awaited<
  ReturnType<typeof getSlackInstallation>
>;
