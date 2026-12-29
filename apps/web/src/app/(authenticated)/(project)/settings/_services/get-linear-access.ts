import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/**
 * Resolves the active Organization, provided the caller administrates it and it
 * has a Linear connection. The two team lookups of the link form need this same
 * preamble. The active Organization rather than any the caller administrates:
 * somebody with two would otherwise read the teams of one with the connection
 * of the other.
 */
export async function getLinearAccess(
  { userId, headers }: { userId: string; headers: Headers },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });

  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }

  const member = await db.member.findFirst({
    where: {
      organizationId: activeOrganization.id,
      userId,
      role: { in: ["owner", "admin"] },
    },
    select: { organizationId: true },
  });

  if (!member) {
    throw new ForbiddenError("Access denied.");
  }

  const installation = await db.linearInstallation.findUnique({
    where: { organizationId: member.organizationId },
    select: { id: true },
  });

  if (!installation) {
    throw new BadRequestError("Linear is not connected.");
  }

  return { organizationId: member.organizationId };
}

export type GetLinearAccessOutput = Awaited<ReturnType<typeof getLinearAccess>>;
