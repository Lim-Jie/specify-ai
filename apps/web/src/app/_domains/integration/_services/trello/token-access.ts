import { inngest } from "@/server/inngest";
import { buildEvent, trelloOAuthRevokedEvent } from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import { decryptToken, encryptToken } from "./token-crypto";
import {
  TrelloNotConnectedError,
  TrelloReauthRequiredError,
} from "./trello-errors";
import {
  listOpenBoards,
  refreshAccessToken,
  type TrelloAccess,
} from "./trello-client";
import { TrelloRequestError } from "./trello-request-error";

// Refresh slightly before the real expiry so a token isn't handed out moments
// before it dies mid-request.
const EXPIRY_SKEW_MS = 60_000;

type StoredAccess = {
  connectionMethod: string;
  apiKey: string | null;
  accessToken: string;
};

type LockedRow = StoredAccess & {
  id: string;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
};

type Renewal =
  | { status: "renewed"; access: TrelloAccess }
  | { status: "refused"; installationId: string };

// No expiry means Atlassian issued a token that does not expire: only a refused
// call can tell it has died.
function isFresh(expiresAt: Date | null): boolean {
  return !expiresAt || expiresAt.getTime() - EXPIRY_SKEW_MS > Date.now();
}

/**
 * Atlassian answers a dead grant on the token endpoint with a 400, 401 or 403
 * (`invalid_grant`, `unauthorized_client`). Anything else, a 429 and a network
 * failure included, says nothing about the grant, so it must leave the
 * Installation connected and be retried.
 */
function isRefusedByAtlassian(error: unknown): boolean {
  return (
    error instanceof TrelloRequestError &&
    [400, 401, 403].includes(error.status)
  );
}

/**
 * Trello sends no revocation webhook: a resource call answered 401 is how a
 * revoked grant is detected. 403 is a permission on one board, not the grant.
 *
 * With an API key, Trello also answers 401 for one board the member lost, in
 * words that change from one address to the next. Unless it names the key or
 * the token, a read that only needs a live token settles it.
 */
async function isRefusedByTrello(
  error: unknown,
  access: TrelloAccess,
): Promise<boolean> {
  if (!(error instanceof TrelloRequestError) || error.status !== 401) {
    return false;
  }
  if (typeof access === "string") return true;
  if (/^invalid (key|token)/i.test(error.body.trim())) return true;

  try {
    await listOpenBoards(access);
    return false;
  } catch (probeError) {
    return (
      probeError instanceof TrelloRequestError && probeError.status === 401
    );
  }
}

function readAccess(row: StoredAccess): TrelloAccess {
  const token = decryptToken(row.accessToken);
  if (row.connectionMethod !== "api_key" || !row.apiKey) return token;
  return { apiKey: decryptToken(row.apiKey), token };
}

const readToken = (access: TrelloAccess) =>
  typeof access === "string" ? access : access.token;

/**
 * Marks the connection for the token Trello refused and answers its id, or null
 * when it has another token by now: a new one must not be marked for the old
 * one's sake.
 */
async function refuseAccess(organizationId: string, refused: TrelloAccess) {
  const installation = await prisma.trelloInstallation.findUnique({
    where: { organizationId },
    select: {
      id: true,
      connectionMethod: true,
      apiKey: true,
      accessToken: true,
    },
  });
  if (!installation) return null;
  if (readToken(readAccess(installation)) !== readToken(refused)) return null;

  const { id, accessToken } = installation;
  const { count } = await prisma.trelloInstallation.updateMany({
    where: { id, accessToken },
    data: { healthState: "reconnect_required" },
  });
  return count > 0 ? id : null;
}

async function notifyReauthRequired(installationId: string) {
  // Emitted after the row is flipped, so the handler reads it already flipped.
  // Notifying from here rather than from each caller means no sync path can
  // drop a revocation on the floor.
  await inngest.send(buildEvent(trelloOAuthRevokedEvent, { installationId }));
}

/**
 * Returns what authorizes a Trello request for the Organization, decrypted: a
 * pasted API key and token as they are, or a valid access token, refreshed
 * lazily when the current one is expired.
 *
 * Atlassian may rotate the refresh token on every refresh and invalidate the
 * old one, so two concurrent refreshes would leave one holding a dead refresh
 * token. The refresh path therefore takes a `FOR UPDATE` row lock and re-checks
 * expiry after acquiring it: the loser of the race returns the token the winner
 * just wrote.
 */
export async function getValidTrelloAccessToken(
  organizationId: string,
): Promise<TrelloAccess> {
  const installation = await prisma.trelloInstallation.findUnique({
    where: { organizationId },
    select: {
      connectionMethod: true,
      apiKey: true,
      accessToken: true,
      tokenExpiresAt: true,
    },
  });

  if (!installation) throw new TrelloNotConnectedError();

  // A pasted token carries no expiry, so it never goes past this point.
  if (isFresh(installation.tokenExpiresAt)) return readAccess(installation);

  try {
    return await refreshUnderLock(organizationId);
  } catch (error) {
    if (error instanceof TrelloReauthRequiredError) {
      await notifyReauthRequired(error.installationId);
    }
    throw error;
  }
}

/**
 * The single seam every Trello call goes through: hands `call` a valid token
 * and turns a 401 from Trello into Reconnect required. Any other failure is
 * rethrown untouched so the caller retries it.
 */
export async function withTrelloAccessToken<T>(
  organizationId: string,
  call: (access: TrelloAccess) => Promise<T>,
  { isSecondTry = false }: { isSecondTry?: boolean } = {},
): Promise<T> {
  const access = await getValidTrelloAccessToken(organizationId);

  try {
    return await call(access);
  } catch (error) {
    if (!(await isRefusedByTrello(error, access))) throw error;

    const installationId = await refuseAccess(organizationId, access);
    if (!installationId) {
      if (isSecondTry) throw error;
      // Connected again in the meantime. Trello did nothing for the old token,
      // so the call is made with the new one.
      return withTrelloAccessToken(organizationId, call, { isSecondTry: true });
    }
    await notifyReauthRequired(installationId);
    throw new TrelloReauthRequiredError(installationId);
  }
}

async function refreshUnderLock(organizationId: string): Promise<TrelloAccess> {
  const renewal = await renewUnderLock(organizationId);
  // Thrown only once the transaction has committed: a throw inside it would
  // roll the reconnect_required flag back with it.
  if (renewal.status === "refused") {
    throw new TrelloReauthRequiredError(renewal.installationId);
  }
  return renewal.access;
}

function renewUnderLock(organizationId: string): Promise<Renewal> {
  return prisma.$transaction(async (tx): Promise<Renewal> => {
    const rows = await tx.$queryRaw<LockedRow[]>`
      SELECT "id", "connectionMethod", "apiKey", "accessToken", "refreshToken", "tokenExpiresAt"
      FROM "trello_installation"
      WHERE "organizationId" = ${organizationId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new TrelloNotConnectedError();

    // Another request refreshed, or a User reconnected, while we waited.
    if (isFresh(row.tokenExpiresAt)) {
      return { status: "renewed", access: readAccess(row) };
    }

    const refuse = async (): Promise<Renewal> => {
      await tx.trelloInstallation.update({
        where: { id: row.id },
        data: { healthState: "reconnect_required" },
      });
      return { status: "refused", installationId: row.id };
    };

    // An expired token with nothing to renew it is a dead grant, not an outage.
    if (!row.refreshToken) return refuse();

    // Decrypted outside the try: a key or payload problem is ours, not a
    // refusal from Atlassian, and must not flip the Installation.
    const currentRefreshToken = decryptToken(row.refreshToken);

    let refreshed;
    try {
      refreshed = await refreshAccessToken(currentRefreshToken);
    } catch (error) {
      if (!isRefusedByAtlassian(error)) throw error;
      return refuse();
    }

    await tx.trelloInstallation.update({
      where: { id: row.id },
      data: {
        accessToken: encryptToken(refreshed.access_token),
        // Keep the stored refresh token when Atlassian does not rotate it.
        refreshToken: refreshed.refresh_token
          ? encryptToken(refreshed.refresh_token)
          : row.refreshToken,
        tokenScope: refreshed.scope,
        tokenExpiresAt: refreshed.expires_in
          ? new Date(Date.now() + refreshed.expires_in * 1000)
          : null,
        healthState: "connected",
        // Recovery re-arms the notification for a later revocation.
        reconnectNotifiedAt: null,
      },
    });

    return { status: "renewed", access: refreshed.access_token };
  });
}
