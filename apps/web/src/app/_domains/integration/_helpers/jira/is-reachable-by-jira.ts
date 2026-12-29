import { isReachableByGitHub } from "../github/is-reachable-by-github";

/**
 * Whether Jira could deliver a webhook to this address. Atlassian accepts https
 * addresses only, on top of the public host that any sender needs.
 */
export function isReachableByJira(baseUrl: string): boolean {
  return (
    URL.canParse(baseUrl) &&
    new URL(baseUrl).protocol === "https:" &&
    isReachableByGitHub(baseUrl)
  );
}
