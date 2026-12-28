import { z } from "zod";
import type { GitHubStateOwner } from "./github-state";

const GitHubAccount = z.object({
  installationId: z.number().int(),
  login: z.string(),
  type: z.string(),
  avatarUrl: z.string().nullable(),
});

/** A GitHub account the App is installed on. */
export type GitHubAccount = z.infer<typeof GitHubAccount>;

/**
 * Accounts that already have the App, for the person to pick one from. Only the
 * card knows the `key` of each, so a link on another website cannot pick.
 */
export const GitHubAccountChoices = z.array(
  GitHubAccount.extend({ key: z.string() }),
);

export type GitHubAccountChoices = z.infer<typeof GitHubAccountChoices>;

export function getGitHubChoicesIdentifier({
  userId,
  organizationId,
}: GitHubStateOwner) {
  return `github-choices:${userId}:${organizationId}`;
}
