import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { getAppUrl } from "@/utils/url/get-app-url";
import { prisma } from "@workspace/db";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  hashAttemptState,
  makeAttemptSecret,
  makeCodeChallenge,
} from "../../_helpers/oauth-attempt";
import { VOICE_SETTINGS_ID } from "../../_helpers/voice-settings-defaults";
import { aiKeyCipher, isAiKeyStorageConfigured } from "../ai-key-crypto";
import { requireAssistantManager } from "../require-assistant-manager";
import { getChatGptAuthorizeUrl, PLAN_SCOPE } from "./chatgpt-client";
import type { CreateChatGptSignInInput } from "./create-chatgpt-sign-in.schema";

const ATTEMPT_MS = 10 * 60_000;
const LOOPBACK_TIMEOUT_MS = 5_000;
// OpenAI allows another port later, never another path.
const CALLBACK_PATH = "/api/chatgpt/callback";

/**
 * Starts a sign-in with ChatGPT and answers where the browser goes. OpenAI
 * sends it back to 127.0.0.1, where the dashboard's cookies may not be, so all
 * that the callback needs is kept here.
 */
export async function createChatGptSignIn(
  {
    organizationId,
    returnTo,
    isNewAccount,
    userId,
  }: CreateChatGptSignInInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireAssistantManager({ organizationId, userId }, db);
  if (!isLocalInstance()) {
    throw new PreconditionFailedError(
      "A ChatGPT subscription is only used when Specify runs on your own computer.",
    );
  }
  if (!isAiKeyStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set VOICE_TOKEN_ENCRYPTION_KEY on this instance before you sign in.",
    );
  }
  const redirectUri = getRedirectUri();
  await requireLoopback(redirectUri);

  const [saved, hostId] = await Promise.all([
    db.chatGptSignIn.findUnique({
      where: { organizationId },
      select: { clientId: true, email: true, scopes: true },
    }),
    upsertHostId(db),
  ]);
  const account = isNewAccount ? null : saved;

  const state = makeAttemptSecret();
  const nonce = makeAttemptSecret();
  const codeVerifier = makeAttemptSecret();
  const now = Date.now();
  await db.chatGptSignInAttempt.deleteMany({
    where: { expiresAt: { lte: new Date(now) } },
  });
  await db.chatGptSignInAttempt.create({
    data: {
      stateHash: hashAttemptState(state),
      expiresAt: new Date(now + ATTEMPT_MS),
      organizationId,
      userId,
      nonce,
      codeVerifier: aiKeyCipher.encrypt(codeVerifier),
      clientId: account?.clientId ?? null,
      redirectUri,
      returnTo,
    },
    select: { stateHash: true },
  });

  return {
    url: getChatGptAuthorizeUrl({
      clientId: account?.clientId ?? null,
      hostId,
      email: account?.email ?? null,
      redirectUri,
      state,
      nonce,
      codeChallenge: makeCodeChallenge(codeVerifier),
      asksForConsent: account !== null && !account.scopes.includes(PLAN_SCOPE),
    }),
  };
}

function getRedirectUri() {
  const { port } = new URL(getAppUrl());
  return `http://127.0.0.1${port ? `:${port}` : ""}${CALLBACK_PATH}`;
}

const PingSchema = z.object({ service: z.literal("specify") });

/**
 * OpenAI does not send anybody back to `localhost`. A server that answers on
 * that name only would leave them on an error page after they signed in, so it
 * is found out before.
 */
async function requireLoopback(redirectUri: string) {
  const answer: unknown = await fetch(`${redirectUri}?ping=1`, {
    signal: AbortSignal.timeout(LOOPBACK_TIMEOUT_MS),
    cache: "no-store",
    redirect: "error",
  })
    .then((response) => response.json())
    .catch(() => null);
  if (PingSchema.safeParse(answer).success) return;
  throw new PreconditionFailedError(
    `ChatGPT sends you back to ${new URL(redirectUri).origin}, where this dashboard does not answer. Start Specify so that it also listens on 127.0.0.1, then try again.`,
  );
}

/** Names this installation to OpenAI, the same way each time. */
async function upsertHostId(db: typeof prisma) {
  const chatGptHostId = `urn:uuid:${randomUUID()}`;
  const where = { id: VOICE_SETTINGS_ID };
  await db.voiceSettings.upsert({
    where,
    create: { ...where, chatGptHostId },
    update: {},
    select: { id: true },
  });
  // Only the first of two at once finds it empty.
  await db.voiceSettings.updateMany({
    where: { ...where, chatGptHostId: null },
    data: { chatGptHostId },
  });
  const settings = await db.voiceSettings.findUnique({
    where,
    select: { chatGptHostId: true },
  });
  return settings?.chatGptHostId ?? chatGptHostId;
}
