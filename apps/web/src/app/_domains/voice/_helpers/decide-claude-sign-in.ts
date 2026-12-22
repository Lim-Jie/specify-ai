/**
 * What the voice assistant of an Organization signs in to Claude with:
 * - `api-key`: the Organization's own key.
 * - `subscription`: the Claude Code sign-in of the computer Specify runs on.
 * - `server`: the voice server's own key, which the dashboard cannot see, or
 *   nothing at all.
 */
export type ClaudeSignIn = "api-key" | "subscription" | "server";

type ClaudeSignInFacts = {
  hasApiKey: boolean;
  isLocalInstance: boolean;
  isSubscriptionRemoved: boolean;
};

/**
 * The Organization's key comes first. A subscription is for its owner's own
 * use, so only a local instance runs on it, and only until an owner or admin
 * removes it. It comes before the voice server's key, so that what the
 * dashboard shows is what answers.
 */
export function decideClaudeSignIn({
  hasApiKey,
  isLocalInstance,
  isSubscriptionRemoved,
}: ClaudeSignInFacts): ClaudeSignIn {
  if (hasApiKey) return "api-key";
  if (isLocalInstance && !isSubscriptionRemoved) return "subscription";
  return "server";
}
