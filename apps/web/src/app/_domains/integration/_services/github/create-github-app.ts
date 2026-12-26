import { Octokit } from "@octokit/core";
import { ConflictError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { z } from "zod";
import { encryptGitHubAppSecrets } from "./github-app-crypto";
import { requireGitHubAppSetUp } from "./require-github-app-set-up";

const CreatedApp = z.object({
  id: z.number().int(),
  client_id: z.string().min(1),
  client_secret: z.string().min(1),
  pem: z.string().min(1),
  // GitHub gives none to an App created without a webhook.
  webhook_secret: z.string().min(1).nullish(),
});

/**
 * Trades the one-time `code` of a manifest for the App's credentials and stores
 * them, secrets encrypted. Returns false when GitHub refuses the code. The
 * Installations recorded so far belong to an earlier App and mean nothing to
 * this one, so they go.
 */
export async function createGitHubApp(
  {
    code,
    userId,
    replacedAppId,
  }: { code: string; userId: string; replacedAppId: number | null },
  db: typeof prisma = prisma,
) {
  await requireGitHubAppSetUp({ userId }, db);

  const current = await db.gitHubApp.findUnique({
    where: { id: "instance" },
    select: { appId: true },
  });
  if ((current?.appId ?? null) !== replacedAppId) {
    throw new ConflictError("Another GitHub App was saved in the meantime.");
  }

  const app = await convertManifestCode(code);
  if (!app) return false;

  const data = {
    appId: app.id,
    clientId: app.client_id,
    secretsCiphertext: encryptGitHubAppSecrets({
      privateKey: app.pem,
      clientSecret: app.client_secret,
      webhookSecret: app.webhook_secret ?? null,
    }),
  };
  await db.$transaction([
    db.gitHubApp.upsert({
      where: { id: "instance" },
      create: { id: "instance", ...data },
      update: data,
    }),
    db.gitHubInstallation.deleteMany(),
  ]);
  return true;
}

async function convertManifestCode(code: string) {
  try {
    const { data } = await new Octokit().request(
      "POST /app-manifests/{code}/conversions",
      { code },
    );
    return CreatedApp.parse(data);
  } catch (error) {
    // The kind of failure alone: the error carries the code, or the App's keys.
    console.error(
      "[github] GitHub did not hand over the new App:",
      error instanceof Error ? error.name : "unknown error",
    );
    return null;
  }
}
