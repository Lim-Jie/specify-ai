import { prisma } from "@workspace/db";
import { randomBytes, randomUUID } from "crypto";
import {
  GITHUB_STATE_LIFETIME_MS,
  getGitHubStateIdentifier,
  getGitHubStatePrefix,
  type GitHubStateContent,
  type GitHubStateOwner,
  type GitHubStatePurpose,
} from "../../_helpers/github/github-state";

/**
 * Opens a round trip to GitHub and returns its `state`: random, valid for ten
 * minutes, and only for this person in this Organization. The other Integrations
 * tie theirs to a cookie alone, which also serves another Organization.
 */
export async function createGitHubState(
  {
    purpose,
    owner,
    content = {},
  }: {
    purpose: GitHubStatePurpose;
    owner: GitHubStateOwner;
    content?: GitHubStateContent;
  },
  db: typeof prisma = prisma,
) {
  const state = randomBytes(32).toString("hex");
  const now = Date.now();

  // A round trip nobody came back from leaves its row behind.
  await db.verification.deleteMany({
    where: {
      identifier: { startsWith: getGitHubStatePrefix(purpose, owner) },
      expiresAt: { lt: new Date(now) },
    },
  });
  await db.verification.create({
    data: {
      id: randomUUID(),
      identifier: getGitHubStateIdentifier(purpose, owner, state),
      value: JSON.stringify(content),
      expiresAt: new Date(now + GITHUB_STATE_LIFETIME_MS),
    },
  });

  return state;
}
