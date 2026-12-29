import { IntegrationConfigurationError } from "../../_services/integration-configuration-error";
import { isReachableByTrello } from "./is-reachable-by-trello";

/**
 * Where Trello delivers one Project link's webhook. Trello refuses a second
 * webhook with the same token, callback and board, so the link id in the query
 * keeps two Projects linked to one Trello board apart, and tells the route which
 * link a delivery is for. Trello signs this exact string, so registration and
 * verification must both build it here.
 *
 * Trello must be able to reach it, which localhost is not, hence the
 * TRELLO_WEBHOOK_BASE_URL override for tunnelled local development.
 */
export function getTrelloWebhookCallbackUrl(linkId: string): string {
  const base = readWebhookBaseUrl();

  if (!base) {
    throw new IntegrationConfigurationError(
      "Cannot resolve the Trello webhook URL: set TRELLO_WEBHOOK_BASE_URL or BETTER_AUTH_URL.",
    );
  }

  return `${base.replace(/\/$/, "")}/api/webhooks/trello?link=${encodeURIComponent(linkId)}`;
}

/**
 * Whether Trello tells this server about the changes on a linked board. It
 * does not for a pasted API key, whose deliveries are signed with a secret
 * nobody gave us, nor when the server has no public address.
 */
export function receivesTrelloWebhooks(connectionMethod: string): boolean {
  if (connectionMethod !== "oauth") return false;
  const base = readWebhookBaseUrl();
  return base !== undefined && isReachableByTrello(base);
}

// An empty variable counts as unset.
function readWebhookBaseUrl(): string | undefined {
  return [
    process.env.TRELLO_WEBHOOK_BASE_URL,
    process.env.BETTER_AUTH_URL,
    process.env.BASE_URL,
  ].find(Boolean);
}
