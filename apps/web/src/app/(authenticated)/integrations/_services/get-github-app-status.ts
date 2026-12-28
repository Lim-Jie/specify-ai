import { readGitHubAppSettings } from "@/app/_domains/integration/_helpers/github/github-app-settings";
import { isReachableByGitHub } from "@/app/_domains/integration/_helpers/github/is-reachable-by-github";
import { findGitHubApp } from "@/app/_domains/integration/_services/github/find-github-app";
import { isGitHubAppStorageConfigured } from "@/app/_domains/integration/_services/github/github-app-crypto";
import { listGitHubAccountChoices } from "@/app/_domains/integration/_services/github/list-github-account-choices";
import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { isCloud } from "@/utils/environment/env";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { prisma } from "@workspace/db";

/**
 * What the GitHub card can offer this person: connecting an account, choosing
 * between accounts, or giving the server the App it lacks. No secret in it.
 */
export async function getGitHubAppStatus(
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
    select: { role: true, user: { select: { role: true } } },
  });
  if (!membership) throw new ForbiddenError("Access denied.");

  const app = await findGitHubApp(db);
  const isReady = Boolean(app?.clientId && app.clientSecret);
  const canConnect = ["owner", "admin"].includes(membership.role);
  const isServerAdmin = !isCloud() && membership.user.role === "admin";

  return {
    isReady,
    canConnect,
    receivesUpdates:
      Boolean(app?.webhookSecret) && isReachableByGitHub(getAuthBaseUrl()),
    choices:
      isReady && canConnect
        ? await listGitHubAccountChoices({ userId, organizationId }, db)
        : [],
    // Null for everyone who cannot change the server's App.
    setUp: isServerAdmin ? await getSetUp(db) : null,
  };
}

export type GetGitHubAppStatusOutput = Awaited<
  ReturnType<typeof getGitHubAppStatus>
>;

async function getSetUp(db: typeof prisma) {
  const settings = readGitHubAppSettings();
  if (settings) {
    return { from: "settings", missingSettings: settings.missing } as const;
  }
  return {
    from: "dashboard",
    canStore: isGitHubAppStorageConfigured(),
    connectedOrganizations: await db.gitHubInstallation.count(),
  } as const;
}
