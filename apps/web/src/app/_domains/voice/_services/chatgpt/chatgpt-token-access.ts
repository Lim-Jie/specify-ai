import { prisma } from "@workspace/db";
import { aiKeyCipher } from "../ai-key-crypto";
import { PLAN_SCOPE, refreshChatGptTokens } from "./chatgpt-client";
import { ChatGptRequestError } from "./chatgpt-errors";

/** The voice agent asks again only below this, so what it gets lasts longer. */
const EXPIRY_SKEW_MS = 5 * 60_000;
/** Enough for a turn, while OpenAI does not answer. */
const LEAST_LIFE_MS = 30_000;
const LOCK_OPTIONS = { maxWait: 5_000, timeout: 15_000 };

/** OpenAI's words for a session that is over and cannot be renewed. */
const ENDED = new Set([
  "invalid_grant",
  "invalid_refresh_token",
  "token_expired",
  "refresh_token_expired",
  "refresh_token_invalidated",
  "refresh_token_reused",
]);

type LockedRow = {
  clientId: string;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: Date | null;
  scopes: string[];
};

export type ChatGptAccess = { accessToken: string; expiresAt: Date };

/**
 * The Organization's access to its ChatGPT plan, renewed when it is about to
 * expire, or null when it has to sign in again. A renewal replaces the refresh
 * token, and two at once would end the session, so it waits for the row and
 * looks at it again. An outage throws, and never signs anybody out.
 */
export async function getChatGptAccess(
  { organizationId }: { organizationId: string },
  db: typeof prisma = prisma,
): Promise<ChatGptAccess | null> {
  const signIn = await db.chatGptSignIn.findUnique({
    where: { organizationId },
    select: { accessToken: true, accessTokenExpiresAt: true, scopes: true },
  });
  if (!signIn?.accessToken || !signIn.scopes.includes(PLAN_SCOPE)) return null;
  const access = readAccess(signIn, EXPIRY_SKEW_MS);
  if (access) return access;

  return db.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<LockedRow[]>`
      SELECT "clientId", "accessToken", "refreshToken", "accessTokenExpiresAt", "scopes"
      FROM "chatgpt_sign_in"
      WHERE "organizationId" = ${organizationId}
      FOR UPDATE
    `;
    if (!row?.accessToken) return null;
    // Renewed by another request while this one waited.
    const renewed = readAccess(row, EXPIRY_SKEW_MS);
    if (renewed) return renewed;

    const signOut = async (forgetsClient: boolean) => {
      const where = { organizationId };
      // OpenAI no longer knows this client: the next sign-in makes a new one.
      if (forgetsClient) await tx.chatGptSignIn.deleteMany({ where });
      else {
        await tx.chatGptSignIn.updateMany({
          where,
          data: {
            accessToken: null,
            refreshToken: null,
            accessTokenExpiresAt: null,
          },
        });
      }
      return null;
    };
    if (!row.refreshToken) return signOut(false);

    // Read outside the try: a changed encryption key is ours to report, and no
    // reason to sign out.
    const refreshToken = aiKeyCipher.decrypt(row.refreshToken);
    try {
      const tokens = await refreshChatGptTokens({
        clientId: row.clientId,
        refreshToken,
      });
      const scopes = tokens.scopes ?? row.scopes;
      await tx.chatGptSignIn.update({
        where: { organizationId },
        data: {
          accessToken: aiKeyCipher.encrypt(tokens.accessToken),
          refreshToken: tokens.refreshToken
            ? aiKeyCipher.encrypt(tokens.refreshToken)
            : row.refreshToken,
          accessTokenExpiresAt: tokens.expiresAt,
          scopes,
        },
        select: { organizationId: true },
      });
      if (!scopes.includes(PLAN_SCOPE)) return null;
      return { accessToken: tokens.accessToken, expiresAt: tokens.expiresAt };
    } catch (error) {
      if (!(error instanceof ChatGptRequestError)) throw error;
      if (error.reason === "invalid_client") return signOut(true);
      if (ENDED.has(error.reason ?? "")) return signOut(false);
      const current = readAccess(row, LEAST_LIFE_MS);
      if (current) return current;
      throw error;
    }
  }, LOCK_OPTIONS);
}

function readAccess(
  {
    accessToken,
    accessTokenExpiresAt: expiresAt,
  }: Pick<LockedRow, "accessToken" | "accessTokenExpiresAt">,
  leastLifeMs: number,
): ChatGptAccess | null {
  if (!accessToken || !expiresAt) return null;
  if (expiresAt.getTime() - leastLifeMs <= Date.now()) return null;
  return { accessToken: aiKeyCipher.decrypt(accessToken), expiresAt };
}
