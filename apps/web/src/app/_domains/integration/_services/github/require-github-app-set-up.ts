import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { isCloud } from "@/utils/environment/env";
import { prisma } from "@workspace/db";
import { readGitHubAppSettings } from "../../_helpers/github/github-app-settings";
import { isGitHubAppStorageConfigured } from "./github-app-crypto";

/**
 * Refuses anyone but the admin of a self-hosted server to create its GitHub App:
 * every Organization on the server shares it. On the cloud instance nobody may,
 * its App comes from the environment.
 */
export async function requireGitHubAppSetUp(
  { userId }: { userId: string },
  db: typeof prisma = prisma,
) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  if (isCloud() || user?.role !== "admin") {
    throw new ForbiddenError(
      "Only the administrator of this server can create its GitHub App.",
    );
  }
  if (readGitHubAppSettings()) {
    throw new PreconditionFailedError(
      "This server takes its GitHub App from the GITHUB_* settings.",
    );
  }
  if (!isGitHubAppStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set VOICE_TOKEN_ENCRYPTION_KEY on this server before you create a GitHub App.",
    );
  }
}
