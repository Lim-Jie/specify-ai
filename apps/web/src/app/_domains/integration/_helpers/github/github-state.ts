import { createHash } from "crypto";
import { z } from "zod";

/** `connect` attaches an Installation, `app` creates the server's App. */
export type GitHubStatePurpose = "connect" | "app";

export type GitHubStateOwner = { userId: string; organizationId: string };

export const GITHUB_STATE_LIFETIME_MS = 10 * 60 * 1000;

export const GitHubStateContent = z.object({
  /** `connect`: the Installation the person chose, when they already did. */
  installationId: z.number().int().optional(),
  /** `app`: the App in use when the person asked for a new one. */
  replacedAppId: z.number().int().nullable().optional(),
});

export type GitHubStateContent = z.infer<typeof GitHubStateContent>;

/** The prefix of every pending request of one person for one purpose. */
export function getGitHubStatePrefix(
  purpose: GitHubStatePurpose,
  { userId, organizationId }: GitHubStateOwner,
) {
  return `github-${purpose}:${userId}:${organizationId}:`;
}

/**
 * Where a `state` is kept. The owner is part of the key, so another person, or
 * the same one in another Organization, does not find it. Only a hash is stored.
 */
export function getGitHubStateIdentifier(
  purpose: GitHubStatePurpose,
  owner: GitHubStateOwner,
  state: string,
) {
  const hash = createHash("sha256").update(state).digest("hex");
  return `${getGitHubStatePrefix(purpose, owner)}${hash}`;
}
