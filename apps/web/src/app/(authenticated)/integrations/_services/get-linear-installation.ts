import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

export async function getLinearInstallation(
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

  const installation = await db.linearInstallation.findUnique({
    where: { organizationId: activeOrganization.id },
    include: {
      installedBy: { include: { user: { select: { name: true } } } },
      projectLinks: { select: { linkHealthIssue: true } },
    },
  });

  if (!installation) return null;

  return {
    id: installation.id,
    linearOrgId: installation.linearOrgId,
    linearOrgName: installation.linearOrgName,
    linearOrgUrlKey: installation.linearOrgUrlKey,
    healthState: installation.healthState,
    connectedWithApiKey: installation.connectedWith === "api_key",
    keyOwnerName: installation.keyOwnerName,
    linkedProjects: installation.projectLinks.length,
    // Only a refused write tells it: Linear says of no key what it may do.
    lacksPermission: installation.projectLinks.some(
      ({ linkHealthIssue }) => linkHealthIssue === "missing_permission",
    ),
    installedByName: installation.installedBy?.user.name ?? null,
    createdAt: installation.createdAt,
  };
}

export type GetLinearInstallationOutput = Awaited<
  ReturnType<typeof getLinearInstallation>
>;
