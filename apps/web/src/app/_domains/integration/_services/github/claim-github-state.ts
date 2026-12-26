import { prisma } from "@workspace/db";
import {
  getGitHubStateIdentifier,
  GitHubStateContent,
  type GitHubStateOwner,
  type GitHubStatePurpose,
} from "../../_helpers/github/github-state";

/**
 * Uses up the `state` GitHub sent back. Null when it was made up, already used,
 * expired, or opened by another person or in another Organization.
 */
export async function claimGitHubState(
  {
    purpose,
    owner,
    state,
  }: { purpose: GitHubStatePurpose; owner: GitHubStateOwner; state: string },
  db: typeof prisma = prisma,
) {
  const record = await db.verification.findFirst({
    where: { identifier: getGitHubStateIdentifier(purpose, owner, state) },
  });
  if (!record) return null;

  // The row count decides, so two returns at once cannot both use it.
  const { count } = await db.verification.deleteMany({
    where: { id: record.id },
  });
  if (count === 0 || record.expiresAt.getTime() <= Date.now()) return null;

  return GitHubStateContent.parse(JSON.parse(record.value));
}
