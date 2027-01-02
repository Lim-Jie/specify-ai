import { inngest } from "@/server/inngest";
import { buildEvent, jiraOAuthRevokedEvent } from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import { decryptToken, encryptToken } from "./token-crypto";
import {
  JiraNotConnectedError,
  JiraOAuthOnlyError,
  JiraReauthRequiredError,
} from "./jira-errors";
import { buildJiraBasicAuthorization } from "../../_helpers/jira/build-jira-basic-authorization";
import { fetchJiraAccount } from "./jira-api-token-client";
import { refreshAccessToken } from "./jira-client";
import { isJiraUnauthorizedError, JiraRequestError } from "./jira-rest-client";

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

function isFresh(expiresAt: Date | null): boolean {
  return !!expiresAt && expiresAt.getTime() - EXPIRY_SKEW_MS > Date.now();
}

/**
 * Atlassian answers a dead grant with a 400, 401 or 403 (`invalid_grant`,
 * `unauthorized_client`): the refresh token will never work again. Anything
 * else, a 429 and a network failure included, says nothing about the grant, so
 * it must leave the installation connected and be retried instead of asking the
 * Organization to reconnect a healthy Jira Installation.
 */
function isRefusedByAtlassian(error: unknown): boolean {
  return (
    error instanceof JiraRequestError && [400, 401, 403].includes(error.status)
  );
}

/**
 * The Authorization header for the Organization's Jira requests, whichever way
 * it connected, once Atlassian is known to accept it.
 *
 * An API token has no expiry to read, so Atlassian is asked who it belongs to
 * first. That answer is also what makes a "not found" that follows a fact about
 * the issue rather than about the token.
 */
export async function getJiraAuthorization(
  organizationId: string,
): Promise<string> {
  const installation = await findCredentials(organizationId);
  if (installation.connectionMethod !== "api_token") {
    return `Bearer ${await getValidJiraAccessToken(organizationId)}`;
  }
  // Atlassian never takes a refused token back, so it is not asked again.
  if (installation.healthState === "reconnect_required") {
    throw new JiraReauthRequiredError(installation.id);
  }

  const authorization = readApiTokenAuthorization(installation);
  try {
    await fetchJiraAccount(authorization, installation.cloudId);
  } catch (error) {
    if (!isJiraUnauthorizedError(error)) throw error;
    await refuseApiToken(installation, error);
  }
  return authorization;
}

/**
 * The same header without asking Atlassian about an API token first, for the
 * scheduled check: it runs every few minutes and asks only when an answer
 * needs it.
 */
export async function getUnverifiedJiraAuthorization(
  organizationId: string,
): Promise<string> {
  const installation = await findCredentials(organizationId);
  return installation.connectionMethod === "api_token"
    ? readApiTokenAuthorization(installation)
    : `Bearer ${await getValidJiraAccessToken(organizationId)}`;
}

async function findCredentials(organizationId: string) {
  const installation = await prisma.jiraInstallation.findUnique({
    where: { organizationId },
    select: {
      id: true,
      cloudId: true,
      connectionMethod: true,
      accountEmail: true,
      accessToken: true,
      healthState: true,
    },
  });
  if (!installation) throw new JiraNotConnectedError();
  return installation;
}

type Credentials = Awaited<ReturnType<typeof findCredentials>>;

function readApiTokenAuthorization({ accountEmail, accessToken }: Credentials) {
  return buildJiraBasicAuthorization({
    email: accountEmail ?? "",
    apiToken: decryptToken(accessToken),
  });
}

/**
 * Records that Atlassian refused this OAuth token, and announces it. Answers
 * false when the connection has another token by now: a new one must not be
 * marked for the old one's sake.
 */
export async function refuseJiraAccessToken(
  installationId: string,
  authorization: string,
): Promise<boolean> {
  const installation = await prisma.jiraInstallation.findUnique({
    where: { id: installationId },
    select: { accessToken: true },
  });
  if (!installation) return false;
  const { accessToken } = installation;
  if (`Bearer ${decryptToken(accessToken)}` !== authorization) return false;

  const { count } = await prisma.jiraInstallation.updateMany({
    where: { id: installationId, accessToken },
    data: { healthState: "reconnect_required" },
  });
  if (count === 0) return false;

  await inngest.send(buildEvent(jiraOAuthRevokedEvent, { installationId }));
  return true;
}

async function refuseApiToken(
  { id, accessToken }: Credentials,
  refusal: JiraRequestError,
): Promise<never> {
  // Guarded on the token that was refused: a new one pasted since then must not
  // be marked for the old one's sake, and the caller's retry will use it.
  const { count } = await prisma.jiraInstallation.updateMany({
    where: { id, accessToken },
    data: { healthState: "reconnect_required" },
  });
  if (count === 0) throw refusal;

  await inngest.send(buildEvent(jiraOAuthRevokedEvent, { installationId: id }));
  throw new JiraReauthRequiredError(id);
}

/**
 * Returns a valid (decrypted) OAuth access token for the organization,
 * refreshing lazily when the current one is expired. Never for a pasted API
 * token, which has no expiry here and would read as expired.
 *
 * Atlassian rotates the refresh token on every refresh and invalidates the old
 * one, so two concurrent refreshes racing on the same installation would leave
 * one holding a dead refresh token — bricking the connection. The refresh path
 * therefore runs inside a transaction that takes a `FOR UPDATE` row lock and
 * re-checks expiry after acquiring it (double-check): the loser of the race sees
 * the token the winner just wrote and returns it instead of refreshing again.
 */
export async function getValidJiraAccessToken(
  organizationId: string,
): Promise<string> {
  const installation = await prisma.jiraInstallation.findUnique({
    where: { organizationId },
    select: { accessToken: true, tokenExpiresAt: true, connectionMethod: true },
  });

  if (!installation) throw new JiraNotConnectedError();
  if (installation.connectionMethod === "api_token") {
    throw new JiraOAuthOnlyError();
  }

  // Fast path: still valid, no lock needed.
  if (isFresh(installation.tokenExpiresAt)) {
    return decryptToken(installation.accessToken);
  }

  try {
    return await refreshUnderLock(organizationId);
  } catch (error) {
    // Emitted after the transaction has committed, so the handler reads the
    // already-flipped row. Notifying from here rather than from each caller means
    // no sync path can drop a revocation on the floor.
    if (error instanceof JiraReauthRequiredError) {
      await inngest.send(
        buildEvent(jiraOAuthRevokedEvent, {
          installationId: error.installationId,
        }),
      );
    }
    throw error;
  }
}

async function refreshUnderLock(organizationId: string): Promise<string> {
  const renewal = await renewUnderLock(organizationId);
  // Thrown only once the transaction has committed: a throw inside it would
  // roll the reconnect_required flag back with it.
  if (renewal.status === "refused") {
    throw new JiraReauthRequiredError(renewal.installationId);
  }
  return renewal.accessToken;
}

function renewUnderLock(organizationId: string): Promise<Renewal> {
  return prisma.$transaction(async (tx): Promise<Renewal> => {
    const rows = await tx.$queryRaw<LockedRow[]>`
      SELECT "id", "accessToken", "refreshToken", "tokenExpiresAt"
      FROM "jira_installation"
      WHERE "organizationId" = ${organizationId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new JiraNotConnectedError();

    // Another request refreshed while we waited for the lock.
    if (isFresh(row.tokenExpiresAt)) {
      return { status: "renewed", accessToken: decryptToken(row.accessToken) };
    }

    const refuse = async (): Promise<Renewal> => {
      await tx.jiraInstallation.update({
        where: { id: row.id },
        data: { healthState: "reconnect_required" },
      });
      return { status: "refused", installationId: row.id };
    };

    if (!row.refreshToken) return refuse();

    // Decrypted outside the try: a key or payload problem is ours, not a
    // refusal from Atlassian, and must not flip the installation.
    const currentRefreshToken = decryptToken(row.refreshToken);

    let refreshed;
    try {
      refreshed = await refreshAccessToken(currentRefreshToken);
    } catch (error) {
      if (!isRefusedByAtlassian(error)) throw error;
      return refuse();
    }

    await tx.jiraInstallation.update({
      where: { id: row.id },
      data: {
        accessToken: encryptToken(refreshed.access_token),
        // Persist the rotated refresh token atomically; fall back to the existing
        // one only if Atlassian omitted it (should not happen with offline_access).
        refreshToken: refreshed.refresh_token
          ? encryptToken(refreshed.refresh_token)
          : row.refreshToken,
        tokenScope: refreshed.scope,
        tokenExpiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
        healthState: "connected",
        // Recovery re-arms the notification: a later revocation must be able to
        // email the organization again.
        reconnectNotifiedAt: null,
      },
    });

    return { status: "renewed", accessToken: refreshed.access_token };
  });
}
