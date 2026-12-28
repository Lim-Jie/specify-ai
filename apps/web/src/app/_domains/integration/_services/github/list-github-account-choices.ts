import { prisma } from "@workspace/db";
import {
  getGitHubChoicesIdentifier,
  GitHubAccountChoices,
} from "../../_helpers/github/github-account-choices";
import type { GitHubStateOwner } from "../../_helpers/github/github-state";

/** The accounts the person's last authorization found, for ten minutes. */
export async function listGitHubAccountChoices(
  owner: GitHubStateOwner,
  db: typeof prisma = prisma,
) {
  const record = await db.verification.findFirst({
    where: {
      identifier: getGitHubChoicesIdentifier(owner),
      expiresAt: { gt: new Date() },
    },
  });
  return record ? GitHubAccountChoices.parse(JSON.parse(record.value)) : [];
}

export type ListGitHubAccountChoicesOutput = Awaited<
  ReturnType<typeof listGitHubAccountChoices>
>;
