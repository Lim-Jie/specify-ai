import { isReachableByGitHub } from "../github/is-reachable-by-github";

type ReceivesLinearWebhooksInput = {
  /** The server's own public address. */
  baseUrl: string;
  /** Without it, every delivery is refused. */
  signingSecret: string | undefined;
};

/**
 * Whether the webhooks of the Linear app can arrive here. Linear delivers to a
 * public https address only. The app sends them, so a connection made with an
 * API key never gets any, whatever this answers.
 */
export function receivesLinearWebhooks({
  baseUrl,
  signingSecret,
}: ReceivesLinearWebhooksInput): boolean {
  return (
    !!signingSecret &&
    new URL(baseUrl).protocol === "https:" &&
    // Judges an address in general, whoever sends.
    isReachableByGitHub(baseUrl)
  );
}
