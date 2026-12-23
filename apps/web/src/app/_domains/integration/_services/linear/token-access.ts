import { prisma } from "@workspace/db";
import { decryptToken, encryptToken } from "./token-crypto";
import {
  LinearNotConnectedError,
  LinearReauthRequiredError,
} from "./linear-errors";
import { refreshAccessToken } from "./linear-client";
import { LinearRequestError } from "./linear-request-error";

// Refresh slightly before the real expiry so a token isn't handed out moments
// before it dies mid-request.
const EXPIRY_SKEW_MS = 60_000;

type LockedRow = {
  id: string;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
};

type Renewal =
  | { status: "renewed"; accessToken: string }
  | { status: "refused"; installationId: string };

// No expiry means Linear issued a token that does not expire: only a refused
// call can tell it has died.
function isFresh(expiresAt: Date | null): boolean {
  return !expiresAt || expiresAt.getTime() - EXPIRY_SKEW_MS > Date.now();
}

/**
 * The token endpoint answers a revoked or lapsed grant with `invalid_grant`,
 * which OAuth 2.0 (RFC 6749, 5.2) sends as a 400, and a client it no longer
 * accepts with a 401. A 5xx, a 429 or a network failure says nothing about the
 * grant, so it leaves the Installation connected and is retried.
 */
function isRefusedByLinear(error: unknown): boolean {
  return (
    error instanceof LinearRequestError &&
    (error.status === 400 || error.status === 401)
  );
}

/**
 * Returns a valid (decrypted) Linear access token for the Organization,
 * renewing it when it has expired. Linear access tokens last 24 hours and every
 * renewal rotates the refresh token, so two concurrent renewals would race on
 * the same refresh token. The renewal therefore takes a `FOR UPDATE` row lock
 * and re-checks expiry after acquiring it: the loser of the race returns the
 * token the winner just wrote.
 */
export async function getValidLinearAccessToken(
  organizationId: string,
): Promise<string> {
  const installation = await prisma.linearInstallation.findUnique({
    where: { organizationId },
    select: { accessToken: true, tokenExpiresAt: true },
  });

  if (!installation) throw new LinearNotConnectedError();

  if (isFresh(installation.tokenExpiresAt)) {
    return decryptToken(installation.accessToken);
  }

  const renewal = await renewUnderLock(organizationId);
  // Thrown only once the transaction has committed: a throw inside it would
  // roll the reconnect_required flag back with it.
  if (renewal.status === "refused") {
    throw new LinearReauthRequiredError(renewal.installationId);
  }
  return renewal.accessToken;
}

function renewUnderLock(organizationId: string): Promise<Renewal> {
  return prisma.$transaction(async (tx): Promise<Renewal> => {
    const rows = await tx.$queryRaw<LockedRow[]>`
      SELECT "id", "accessToken", "refreshToken", "tokenExpiresAt"
      FROM "linear_installation"
      WHERE "organizationId" = ${organizationId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new LinearNotConnectedError();

    // Another request renewed while we waited for the lock.
    if (isFresh(row.tokenExpiresAt)) {
      return { status: "renewed", accessToken: decryptToken(row.accessToken) };
    }

    const refuse = async (): Promise<Renewal> => {
      await tx.linearInstallation.update({
        where: { id: row.id },
        data: { healthState: "reconnect_required" },
      });
      return { status: "refused", installationId: row.id };
    };

    // An expired token with nothing to renew it is a dead grant, not an outage.
    if (!row.refreshToken) return refuse();

    // Decrypted outside the try: a key or payload problem is ours, not a
    // refusal from Linear, and must not flip the Installation.
    const currentRefreshToken = decryptToken(row.refreshToken);

    // Should the commit fail after Linear answered, Linear accepts the same
    // refresh token again for 30 minutes, so the next attempt still renews.
    let refreshed;
    try {
      refreshed = await refreshAccessToken(currentRefreshToken);
    } catch (error) {
      if (!isRefusedByLinear(error)) throw error;
      return refuse();
    }

    await tx.linearInstallation.update({
      where: { id: row.id },
      data: {
        accessToken: encryptToken(refreshed.access_token),
        // Linear returns a new refresh token with every renewal; keep the
        // stored one only if it ever omits it.
        refreshToken: refreshed.refresh_token
          ? encryptToken(refreshed.refresh_token)
          : row.refreshToken,
        tokenScope: refreshed.scope,
        tokenExpiresAt: refreshed.expires_in
          ? new Date(Date.now() + refreshed.expires_in * 1000)
          : null,
        healthState: "connected",
      },
    });

    return { status: "renewed", accessToken: refreshed.access_token };
  });
}
