import { isCloud } from "@/utils/environment/env";
import { prisma } from "@workspace/db";
import { readGitHubAppSettings } from "../../_helpers/github/github-app-settings";
import type { GitHubAppCredentials } from "../../_types/github-app";
import { decryptGitHubAppSecrets } from "./github-app-crypto";

/**
 * The GitHub App this server acts as, or null when it has none it can use. The
 * environment wins; a self-hosted server falls back on the App created from the
 * dashboard. It carries secrets: never return it to a browser.
 */
export async function findGitHubApp(
  db: typeof prisma = prisma,
): Promise<GitHubAppCredentials | null> {
  const settings = readGitHubAppSettings();
  if (settings) return settings.app;
  if (isCloud()) return null;

  const stored = await db.gitHubApp.findUnique({ where: { id: "instance" } });
  if (!stored) return null;

  const secrets = decryptGitHubAppSecrets(stored.secretsCiphertext);
  if (!secrets) {
    console.error(
      "[github] The stored GitHub App cannot be read: VOICE_TOKEN_ENCRYPTION_KEY is missing or has changed.",
    );
    return null;
  }

  return {
    appId: String(stored.appId),
    clientId: stored.clientId,
    ...secrets,
  };
}

export type FindGitHubAppOutput = Awaited<ReturnType<typeof findGitHubApp>>;
