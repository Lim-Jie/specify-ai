import { isTrelloOAuthConfigured } from "@/app/_domains/integration/_helpers/trello/is-trello-oauth-configured";
import { isTrelloTokenStorageConfigured } from "@/app/_domains/integration/_services/trello/token-crypto";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/** The ways this person can connect Trello on this server. No secret in it. */
export async function getTrelloSetUp(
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
    canConnect: ["owner", "admin"].includes(membership.role),
    canStore: isTrelloTokenStorageConfigured(),
    hasOAuth: isTrelloOAuthConfigured(),
  };
}

export type GetTrelloSetUpOutput = Awaited<ReturnType<typeof getTrelloSetUp>>;
