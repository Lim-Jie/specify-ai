import { isSlackOAuthAvailable } from "@/app/_domains/integration/_helpers/slack/is-slack-oauth-available";
import { hasSlackIntegrationAccess } from "@/app/_domains/integration/_services/slack/has-slack-integration-access";
import { isSlackTokenStorageConfigured } from "@/app/_domains/integration/_services/slack/token-crypto";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { prisma } from "@workspace/db";

/** The ways of connecting Slack that this server can offer this person. */
export async function getSlackSetUp(
  { headers, userId }: { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });
  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }
  const organizationId = activeOrganization.id;

  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { role: true },
  });
  if (!membership) throw new ForbiddenError("Access denied.");

  return {
    canConnect: ["owner", "admin"].includes(membership.role),
    isInPlan: await hasSlackIntegrationAccess(organizationId),
    canStoreToken: isSlackTokenStorageConfigured(),
    isOAuthAvailable: isSlackOAuthAvailable(getAuthBaseUrl()),
  };
}

export type GetSlackSetUpOutput = Awaited<ReturnType<typeof getSlackSetUp>>;
