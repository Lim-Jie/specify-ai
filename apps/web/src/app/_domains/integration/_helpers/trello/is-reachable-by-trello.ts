import { isReachableByGitHub } from "../github/is-reachable-by-github";

/**
 * Whether Trello could deliver a webhook to this server, judged by its address
 * alone. When it cannot, Specify looks at the linked Trello boards itself.
 */
export function isReachableByTrello(baseUrl: string): boolean {
  return new URL(baseUrl).protocol === "https:" && isReachableByGitHub(baseUrl);
}
