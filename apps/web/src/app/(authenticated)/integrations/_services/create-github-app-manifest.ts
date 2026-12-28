import { buildGitHubAppManifest } from "@/app/_domains/integration/_helpers/github/build-github-app-manifest";
import { createGitHubState } from "@/app/_domains/integration/_services/github/create-github-state";
import { requireGitHubAppSetUp } from "@/app/_domains/integration/_services/github/require-github-app-set-up";
import { auth } from "@/server/auth";
import { BadRequestError } from "@/server/errors/domain-errors";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { prisma } from "@workspace/db";
import type { CreateGitHubAppManifestInput } from "./create-github-app-manifest.schema";

/**
 * The form the browser posts to GitHub to create this server's App: the address
 * it goes to and the manifest it carries.
 */
export async function createGitHubAppManifest(
  {
    gitHubOrganization,
    headers,
    userId,
  }: CreateGitHubAppManifestInput & { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  await requireGitHubAppSetUp({ userId }, db);

  const activeOrganization = await auth.api.getFullOrganization({ headers });
  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }

  const current = await db.gitHubApp.findUnique({
    where: { id: "instance" },
    select: { appId: true },
  });
  const state = await createGitHubState(
    {
      purpose: "app",
      owner: { userId, organizationId: activeOrganization.id },
      content: { replacedAppId: current?.appId ?? null },
    },
    db,
  );

  const settingsPath = gitHubOrganization
    ? `organizations/${encodeURIComponent(gitHubOrganization)}/settings`
    : "settings";

  return {
    action: `https://github.com/${settingsPath}/apps/new?${new URLSearchParams({ state })}`,
    manifest: JSON.stringify(buildGitHubAppManifest(getAuthBaseUrl())),
  };
}
