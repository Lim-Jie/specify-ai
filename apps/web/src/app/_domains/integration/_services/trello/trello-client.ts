// Trello OAuth 2.0 (3LO) runs on Atlassian's authorization server, but every
// resource call goes to trello.com with a Bearer token, unlike Jira's
// api.atlassian.com gateway. The flow requires PKCE even from a confidential
// client. An API key and its token, pasted by a User, reach the same resources.
import { createHash, randomBytes } from "crypto";
import { IntegrationConfigurationError } from "../integration-configuration-error";
import { TrelloRequestError } from "./trello-request-error";

export const TRELLO_OAUTH_AUTHORIZE_URL =
  "https://auth.atlassian.com/authorize";
const TRELLO_OAUTH_TOKEN_URL = "https://auth.atlassian.com/oauth/token";
const TRELLO_API_BASE_URL = "https://api.trello.com/1";

// `offline_access` is what makes Atlassian return a refresh token; without it
// the connection would die at the first access-token expiry. read:member names
// the authorizing member; read/write:board cover boards, lists, cards and
// attachments.
export const TRELLO_OAUTH_SCOPES =
  "read:member:trello read:board:trello write:board:trello offline_access";

export type TrelloTokenResponse = {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  expires_in?: number;
  scope: string;
};

/** An API key, and the token a member allowed for it. */
export type TrelloKeyAccess = { apiKey: string; token: string };

/** What authorizes a request: the access token of an OAuth grant, or a pasted key. */
export type TrelloAccess = string | TrelloKeyAccess;

export type TrelloMember = {
  id: string;
  fullName: string;
  username: string;
};

function getClientCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.TRELLO_CLIENT_ID;
  const clientSecret = process.env.TRELLO_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new IntegrationConfigurationError(
      "TRELLO_CLIENT_ID / TRELLO_CLIENT_SECRET are not set.",
    );
  }
  return { clientId, clientSecret };
}

export async function exchangeOAuthCode({
  code,
  redirectUri,
  codeVerifier,
}: {
  code: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<TrelloTokenResponse> {
  const { clientId, clientSecret } = getClientCredentials();

  const res = await fetch(TRELLO_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }),
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), "/oauth/token");
  }

  return (await res.json()) as TrelloTokenResponse;
}

export async function refreshAccessToken(
  refreshToken: string,
): Promise<TrelloTokenResponse> {
  const { clientId, clientSecret } = getClientCredentials();

  const res = await fetch(TRELLO_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), "/oauth/token");
  }

  return (await res.json()) as TrelloTokenResponse;
}

export type TrelloBoard = {
  id: string;
  name: string;
  url: string;
};

export type TrelloList = {
  id: string;
  name: string;
};

// Long enough for a board of 1,000 cards. A read that hangs is asked again
// later, while a write may have gone through, so writes have no limit.
const READ_TIMEOUT_MS = 15_000;

/**
 * Always a header, never the address, which proxies and servers write to their
 * logs. The values are quoted in it, so they may hold letters and digits only.
 */
function getAuthorizationHeader(access: TrelloAccess): string {
  if (typeof access === "string") return `Bearer ${access}`;

  const { apiKey, token } = access;
  if (![apiKey, token].every((value) => /^[A-Za-z0-9]+$/.test(value))) {
    throw new IntegrationConfigurationError(
      "The Trello API key and token may hold letters and digits only.",
    );
  }
  return `OAuth oauth_consumer_key="${apiKey}", oauth_token="${token}"`;
}

async function getTrelloResource<T>(
  access: TrelloAccess,
  path: string,
): Promise<T> {
  const res = await fetch(`${TRELLO_API_BASE_URL}${path}`, {
    headers: {
      Authorization: getAuthorizationHeader(access),
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), path);
  }

  return (await res.json()) as T;
}

async function postTrelloResource<T>(
  access: TrelloAccess,
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${TRELLO_API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      Authorization: getAuthorizationHeader(access),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), path);
  }

  return (await res.json()) as T;
}

async function putTrelloResource<T>(
  access: TrelloAccess,
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${TRELLO_API_BASE_URL}${path}`, {
    method: "PUT",
    headers: {
      Authorization: getAuthorizationHeader(access),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), path);
  }

  return (await res.json()) as T;
}

async function deleteTrelloResource(
  access: TrelloAccess,
  path: string,
): Promise<void> {
  const res = await fetch(`${TRELLO_API_BASE_URL}${path}`, {
    method: "DELETE",
    headers: {
      Authorization: getAuthorizationHeader(access),
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), path);
  }
}

export function getAuthorizedMember(
  access: TrelloAccess,
): Promise<TrelloMember> {
  return getTrelloResource(access, "/members/me?fields=id,fullName,username");
}

// The boards of the authorizing member, which are every board the Installation
// can reach. Closed boards cannot take new cards, so they are never offered.
export function listOpenBoards(access: TrelloAccess): Promise<TrelloBoard[]> {
  return getTrelloResource(
    access,
    "/members/me/boards?filter=open&fields=id,name,url",
  );
}

export function listOpenBoardLists(
  access: TrelloAccess,
  boardId: string,
): Promise<TrelloList[]> {
  return getTrelloResource(
    access,
    `/boards/${encodeURIComponent(boardId)}/lists?filter=open&fields=id,name`,
  );
}

export type TrelloBoardWithLists = {
  id: string;
  closed: boolean;
  lists: { id: string; closed: boolean }[];
};

// One call for the board and every list, archived included, so the link health
// check can tell an archived list from a deleted one at no extra cost.
export function getBoardWithLists(
  access: TrelloAccess,
  boardId: string,
): Promise<TrelloBoardWithLists> {
  return getTrelloResource(
    access,
    `/boards/${encodeURIComponent(boardId)}?fields=id,closed&lists=all&list_fields=id,closed`,
  );
}

// A Trello label may have a color and no name, or a name and no color.
export type TrelloLabel = {
  id: string;
  name: string;
  color: string | null;
};

export function listBoardLabels(
  access: TrelloAccess,
  boardId: string,
): Promise<TrelloLabel[]> {
  return getTrelloResource(
    access,
    `/boards/${encodeURIComponent(boardId)}/labels?fields=id,name,color`,
  );
}

export type TrelloCard = {
  id: string;
  shortLink: string;
  url: string;
  idList: string;
  closed: boolean;
};

export function createCard(
  access: TrelloAccess,
  input: {
    listId: string;
    name: string;
    description: string;
    labelIds: string[];
  },
): Promise<TrelloCard> {
  return postTrelloResource(access, "/cards", {
    idList: input.listId,
    name: input.name,
    desc: input.description,
    pos: "top",
    idLabels: input.labelIds,
  });
}

export type TrelloCardPosition = {
  id: string;
  idBoard: string;
  idList: string;
  closed: boolean;
};

export function getCard(
  access: TrelloAccess,
  cardId: string,
): Promise<TrelloCardPosition> {
  return getTrelloResource(
    access,
    `/cards/${encodeURIComponent(cardId)}?fields=id,idBoard,idList,closed`,
  );
}

/** The most cards Trello returns at once. */
export const TRELLO_CARD_PAGE_SIZE = 1000;

/**
 * Every card of a board, archived ones included, newest first. `before` is the
 * id of a card: an id opens with its creation time.
 */
export function listBoardCards(
  access: TrelloAccess,
  boardId: string,
  { before }: { before?: string } = {},
): Promise<Omit<TrelloCardPosition, "idBoard">[]> {
  const page = before ? `&before=${encodeURIComponent(before)}` : "";
  return getTrelloResource(
    access,
    `/boards/${encodeURIComponent(boardId)}/cards?filter=all&fields=id,idList,closed&limit=${TRELLO_CARD_PAGE_SIZE}${page}`,
  );
}

// JSON drops an undefined field, so an absent write leaves it as it is.
export function updateCard(
  access: TrelloAccess,
  cardId: string,
  input: { listId?: string; closed: boolean; dueComplete?: boolean },
): Promise<TrelloCard> {
  return putTrelloResource(access, `/cards/${encodeURIComponent(cardId)}`, {
    idList: input.listId,
    closed: input.closed,
    dueComplete: input.dueComplete,
  });
}

export function updateCardDescription(
  access: TrelloAccess,
  cardId: string,
  description: string,
): Promise<TrelloCard> {
  return putTrelloResource(access, `/cards/${encodeURIComponent(cardId)}`, {
    desc: description,
  });
}

// Trello refuses a file over 10 MB on a free Workspace, the lowest limit any
// board can have.
export const TRELLO_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export type TrelloAttachment = {
  id: string;
};

// Multipart, unlike every other write: Trello reads the file from a `file` part.
export async function createCardAttachment(
  access: TrelloAccess,
  cardId: string,
  input: { file: Buffer; name: string; mimeType: string; setCover: boolean },
): Promise<TrelloAttachment> {
  const path = `/cards/${encodeURIComponent(cardId)}/attachments`;
  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(input.file)], { type: input.mimeType }),
    input.name,
  );
  form.append("name", input.name);
  form.append("mimeType", input.mimeType);
  form.append("setCover", String(input.setCover));

  const res = await fetch(`${TRELLO_API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      Authorization: getAuthorizationHeader(access),
      Accept: "application/json",
    },
    body: form,
  });

  if (!res.ok) {
    throw new TrelloRequestError(res.status, await res.text(), path);
  }

  return (await res.json()) as TrelloAttachment;
}

export type TrelloWebhook = {
  id: string;
};

// Trello sends a HEAD request to `callbackURL` before it accepts the webhook,
// so the route must already answer it.
export function createWebhook(
  access: TrelloAccess,
  input: { callbackUrl: string; boardId: string },
): Promise<TrelloWebhook> {
  return postTrelloResource(access, "/webhooks", {
    callbackURL: input.callbackUrl,
    idModel: input.boardId,
    description: "Specify",
  });
}

export function deleteWebhook(
  access: TrelloAccess,
  webhookId: string,
): Promise<void> {
  return deleteTrelloResource(
    access,
    `/webhooks/${encodeURIComponent(webhookId)}`,
  );
}

export function getTrelloOAuthRedirectUri(): string {
  const explicit = process.env.TRELLO_OAUTH_REDIRECT_URI;
  if (explicit) return explicit;
  const base = process.env.BETTER_AUTH_URL ?? process.env.BASE_URL;
  if (!base) {
    throw new IntegrationConfigurationError(
      "Cannot resolve Trello OAuth redirect URI: set TRELLO_OAUTH_REDIRECT_URI or BETTER_AUTH_URL.",
    );
  }
  return `${base.replace(/\/$/, "")}/api/trello/callback`;
}

export function createPkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}
