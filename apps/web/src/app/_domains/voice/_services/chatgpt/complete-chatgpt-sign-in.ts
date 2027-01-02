import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import { formatConnectionRef } from "../../_helpers/ai-connection-ref";
import { pickStartModel } from "../../_helpers/ai-providers";
import { hashAttemptState } from "../../_helpers/oauth-attempt";
import { aiKeyCipher } from "../ai-key-crypto";
import { fetchProviderModels } from "../ai-provider-client";
import {
  CHATGPT_ISSUER,
  type ChatGptTokens,
  exchangeChatGptCode,
  NEW_CLIENT_ID,
  PLAN_SCOPE,
  readChatGptIdentity,
  revokeChatGptSession,
} from "./chatgpt-client";
import { ChatGptRequestError } from "./chatgpt-errors";

/** What the page says once the browser is back. */
export type ChatGptOutcome =
  /** Connected, for the first time: OpenAI wants the person told what it uses. */
  | "welcome"
  | "connected"
  /** The person said no, to all of it or to the use of their plan. */
  | "declined"
  | "no_plan"
  /** Not the account that this connection is for. */
  | "other_account"
  | "expired"
  | "forbidden"
  | "failed";

type CompleteChatGptSignInInput = {
  /** What OpenAI added to the address of the callback. */
  params: URLSearchParams;
  /** Of the dashboard's own session, or null when nobody is signed in. */
  userId: string | null;
};

type Attempt = {
  organizationId: string;
  clientId: string | null;
  nonce: string;
  codeVerifier: string;
  redirectUri: string;
};

/**
 * Finishes a sign-in with ChatGPT: once, within its time, and only for whoever
 * started it, while they may still change what the assistant runs on.
 */
export async function completeChatGptSignIn(
  { params, userId }: CompleteChatGptSignInInput,
  db: typeof prisma = prisma,
): Promise<{ outcome: ChatGptOutcome; returnTo: string | null }> {
  const stateHash = hashAttemptState(params.get("state") ?? "");
  const attempt = await db.chatGptSignInAttempt.findUnique({
    where: { stateHash },
  });
  if (!attempt) return { outcome: "expired", returnTo: null };
  // Left as it is: somebody else's visit must not end it.
  if (attempt.userId !== userId) return { outcome: "failed", returnTo: null };

  const { returnTo } = attempt;
  // The first of two visits takes it, and the second finds nothing.
  const { count } = await db.chatGptSignInAttempt.deleteMany({
    where: { stateHash, expiresAt: { gt: new Date() } },
  });
  if (count === 0) return { outcome: "expired", returnTo };

  const membership = await db.member.findFirst({
    where: {
      organizationId: attempt.organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
    select: { id: true },
  });
  if (!membership || !isLocalInstance()) {
    return { outcome: "forbidden", returnTo };
  }

  try {
    return { outcome: await finish(attempt, params, db), returnTo };
  } catch (error) {
    if (!(error instanceof ChatGptRequestError)) throw error;
    console.warn(`[chatgpt] ${error.message}`);
    return { outcome: "failed", returnTo };
  }
}

async function finish(
  attempt: Attempt,
  params: URLSearchParams,
  db: typeof prisma,
): Promise<ChatGptOutcome> {
  const { organizationId } = attempt;
  if (params.get("error") === "access_denied") return "declined";
  const code = params.get("code");
  const clientId = readClientId(attempt, params);
  if (params.has("error") || !code || !clientId) return "failed";

  const tokens = await exchangeChatGptCode({
    clientId,
    code,
    codeVerifier: aiKeyCipher.decrypt(attempt.codeVerifier),
    redirectUri: attempt.redirectUri,
  });
  const identity =
    tokens.idToken &&
    (await readChatGptIdentity({
      idToken: tokens.idToken,
      clientId,
      nonce: attempt.nonce,
    }));
  if (!identity) return "failed";

  const saved = await db.chatGptSignIn.findUnique({
    where: { organizationId },
    select: { clientId: true, subject: true, scopes: true, refreshToken: true },
  });
  const isKnown = saved?.clientId === clientId;
  if (isKnown && saved.subject !== identity.subject) return "other_account";

  const canUsePlan = tokens.scopes?.includes(PLAN_SCOPE) ?? false;
  await storeSignIn({ organizationId, clientId, identity, tokens }, db);
  if (saved?.refreshToken && !isKnown) {
    await endSession(saved.clientId, saved.refreshToken);
  }
  if (!canUsePlan) return "no_plan";
  return isKnown && saved.scopes.includes(PLAN_SCOPE) ? "connected" : "welcome";
}

/**
 * The id OpenAI issued for this account. A new one comes with the callback; one
 * that signed in before keeps its own, and an answer for another is refused.
 */
function readClientId(attempt: Attempt, params: URLSearchParams) {
  const issuer = params.get("iss");
  if (issuer !== null && issuer !== CHATGPT_ISSUER) return null;
  const issued = params.get("client_id");
  if (attempt.clientId) {
    return issued === null || issued === attempt.clientId
      ? attempt.clientId
      : null;
  }
  const isIssued =
    issued !== NEW_CLIENT_ID && /^[\w.-]{1,200}$/.test(issued ?? "");
  return isIssued ? issued : null;
}

type StoreSignInInput = {
  organizationId: string;
  clientId: string;
  identity: { subject: string; email: string | null };
  tokens: ChatGptTokens;
};

async function storeSignIn(
  { organizationId, clientId, identity, tokens }: StoreSignInInput,
  db: typeof prisma,
) {
  const canUsePlan = tokens.scopes?.includes(PLAN_SCOPE) ?? false;
  const connection = { kind: "subscription", provider: "openai" } as const;
  const where = {
    organizationId_kind_provider: { organizationId, ...connection },
  };
  const stored = await db.aiConnection.findUnique({
    where,
    select: { model: true },
  });
  const model = canUsePlan
    ? await chooseModel(tokens.accessToken, stored?.model ?? null)
    : null;
  const signIn = {
    clientId,
    ...identity,
    accessToken: aiKeyCipher.encrypt(tokens.accessToken),
    refreshToken: tokens.refreshToken
      ? aiKeyCipher.encrypt(tokens.refreshToken)
      : null,
    accessTokenExpiresAt: tokens.expiresAt,
    scopes: tokens.scopes ?? [],
  };

  await db.$transaction(async (tx) => {
    await tx.chatGptSignIn.upsert({
      where: { organizationId },
      create: { organizationId, ...signIn },
      update: signIn,
      select: { organizationId: true },
    });
    // Signed in without the use of the plan, there is nothing to run on.
    if (!canUsePlan) {
      await tx.aiConnection.deleteMany({
        where: { organizationId, ...connection },
      });
      return;
    }
    await tx.aiConnection.upsert({
      where,
      create: { organizationId, ...connection, model },
      update: { model },
      select: { organizationId: true },
    });
    await tx.organization.update({
      where: { id: organizationId },
      data: { aiConnectionInUse: formatConnectionRef(connection) },
      select: { id: true },
    });
  });
}

/** The one picked before, unless the plan is known not to offer it anymore. */
async function chooseModel(accessToken: string, picked: string | null) {
  const answer = await fetchProviderModels({
    provider: "openai",
    apiKey: accessToken,
    baseUrl: null,
  });
  if (answer.failure) return picked;
  return answer.models.some(({ id }) => id === picked)
    ? picked
    : pickStartModel("openai", answer.models);
}

// The account that was here before. It is replaced either way, and its owner
// can still disconnect Specify in ChatGPT.
async function endSession(clientId: string, refreshToken: string) {
  try {
    await revokeChatGptSession({
      clientId,
      refreshToken: aiKeyCipher.decrypt(refreshToken),
    });
  } catch {
    console.warn(
      "[chatgpt] The session of the previous account was not ended.",
    );
  }
}
