import { isJiraOAuthConfigured } from "@/app/_domains/integration/_services/jira/jira-client";
import { getJiraTokenStorageProblem } from "@/app/_domains/integration/_services/jira/token-crypto";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { isCloud } from "@/utils/environment/env";
import { prisma } from "@workspace/db";

/** The ways this server and this person can connect Jira. No secret in it. */
export async function getJiraConnectionOptions(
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
  if (!membership) throw new ForbiddenError("Access denied.");

  const canConnect = ["owner", "admin"].includes(membership.role);
  return {
    canConnect,
    acceptsOAuth: isJiraOAuthConfigured(),
    // Atlassian does not let a hosted service collect API tokens.
    acceptsApiToken: !isCloud(),
    storageProblem: canConnect ? getJiraTokenStorageProblem() : null,
  };
}

export type GetJiraConnectionOptionsOutput = Awaited<
  ReturnType<typeof getJiraConnectionOptions>
>;
