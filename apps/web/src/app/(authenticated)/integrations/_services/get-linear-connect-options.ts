import { isLinearOAuthConfigured } from "@/app/_domains/integration/_services/linear/linear-client";
import { isTokenStorageConfigured } from "@/app/_domains/integration/_services/linear/token-crypto";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/** Which ways to connect Linear this server offers, and whether the caller may. */
export async function getLinearConnectOptions(
  { headers, userId }: { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });

  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: activeOrganization.id, userId },
    select: { role: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  return {
    canConnect: membership.role === "owner" || membership.role === "admin",
    canStoreToken: isTokenStorageConfigured(),
    hasOAuth: isLinearOAuthConfigured(),
  };
}

export type GetLinearConnectOptionsOutput = Awaited<
  ReturnType<typeof getLinearConnectOptions>
>;
