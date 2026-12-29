import { z } from "zod";
import { JwksSchema, verifyIdToken } from "../../_helpers/verify-id-token";
import { ChatGptRequestError } from "./chatgpt-errors";

// From https://auth.openai.com/.well-known/openid-configuration.
export const CHATGPT_ISSUER = "https://auth.openai.com";
const AUTHORIZE_URL = `${CHATGPT_ISSUER}/api/accounts/authorize`;
const TOKEN_URL = `${CHATGPT_ISSUER}/api/accounts/oauth/token`;
const REVOKE_URL = `${CHATGPT_ISSUER}/api/accounts/oauth/revoke`;
const JWKS_URL = `${CHATGPT_ISSUER}/.well-known/jwks.json`;

const RESOURCE = "https://api.openai.com/v1";
/** Lets the assistant use the plan. A person can leave it out. */
export const PLAN_SCOPE = "chatgpt.tokens.use.direct";
const SCOPES = [
  ...["openid", "profile", "email"],
  ...["offline_access", "resource.invoke", PLAN_SCOPE],
].join(" ");

/** Registers a new client for an account. OpenAI answers with its own id. */
export const NEW_CLIENT_ID = "dynamic_agent_client";

/** Somebody waits at the callback. */
const SIGN_IN_TIMEOUT_MS = 10_000;
/** The voice agent waits five seconds for its start, which this is a part of. */
const REFRESH_TIMEOUT_MS = 4_000;
const REVOKE_RETRY_AFTER_MS = [300, 900];

const TokensSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  id_token: z.string().optional(),
  expires_in: z.number().positive(),
  scope: z.string().optional(),
});

export type ChatGptTokens = {
  accessToken: string;
  refreshToken: string | null;
  idToken: string | null;
  expiresAt: Date;
  /** Null when OpenAI did not say, which leaves them as they were. */
  scopes: string[] | null;
};

type AuthorizeInput = {
  /** Of an account that signed in before, or null for a new one. */
  clientId: string | null;
  hostId: string;
  email: string | null;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
  /** Asks again for what the person left out the last time. */
  asksForConsent: boolean;
};

/** Where the browser goes to sign in. */
export function getChatGptAuthorizeUrl({
  clientId,
  hostId,
  email,
  redirectUri,
  state,
  nonce,
  codeChallenge,
  asksForConsent,
}: AuthorizeInput): string {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: clientId ?? NEW_CLIENT_ID,
    // Only for a new client: a person may have given it a name of their own.
    ...(clientId ? {} : { agent_name_hint: "Specify" }),
    ext_agent_host_id: hostId,
    ...(clientId && email ? { login_hint: email } : {}),
    response_type: "code",
    redirect_uri: redirectUri,
    scope: SCOPES,
    resource: RESOURCE,
    state,
    nonce,
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
    ...(asksForConsent ? { prompt: "consent" } : {}),
  }).toString();
  return url.toString();
}

export function exchangeChatGptCode(input: {
  clientId: string;
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<ChatGptTokens> {
  return requestTokens(
    {
      grant_type: "authorization_code",
      client_id: input.clientId,
      code: input.code,
      code_verifier: input.codeVerifier,
      redirect_uri: input.redirectUri,
      resource: RESOURCE,
    },
    SIGN_IN_TIMEOUT_MS,
  );
}

export function refreshChatGptTokens(input: {
  clientId: string;
  refreshToken: string;
}): Promise<ChatGptTokens> {
  return requestTokens(
    {
      grant_type: "refresh_token",
      client_id: input.clientId,
      refresh_token: input.refreshToken,
      resource: RESOURCE,
    },
    REFRESH_TIMEOUT_MS,
  );
}

/** Whether OpenAI confirmed the end of the session. */
export async function revokeChatGptSession(input: {
  clientId: string;
  refreshToken: string;
}): Promise<boolean> {
  for (const retryAfter of [...REVOKE_RETRY_AFTER_MS, null]) {
    const response = await post(
      REVOKE_URL,
      {
        token: input.refreshToken,
        token_type_hint: "refresh_token",
        client_id: input.clientId,
      },
      REFRESH_TIMEOUT_MS,
    ).catch(() => null);
    if (response?.ok) return true;
    // Refused for good: only an outage is worth another try.
    if (response && response.status < 500) return false;
    if (retryAfter === null) return false;
    await new Promise((resolve) => setTimeout(resolve, retryAfter));
  }
  return false;
}

/** Who signed in, or null when the ID token does not hold. */
export async function readChatGptIdentity(input: {
  idToken: string;
  clientId: string;
  nonce: string;
}) {
  const response = await fetch(JWKS_URL, {
    signal: AbortSignal.timeout(SIGN_IN_TIMEOUT_MS),
    cache: "no-store",
    redirect: "error",
  }).catch(() => null);
  if (!response?.ok) {
    throw new ChatGptRequestError(response?.status ?? null, null);
  }
  const { data: jwks } = JwksSchema.safeParse(await readJson(response));
  if (!jwks) throw new ChatGptRequestError(response.status, null);
  return verifyIdToken({
    idToken: input.idToken,
    jwks,
    issuer: CHATGPT_ISSUER,
    audience: input.clientId,
    nonce: input.nonce,
    now: new Date(),
  });
}

async function requestTokens(
  form: Record<string, string>,
  timeout: number,
): Promise<ChatGptTokens> {
  const response = await post(TOKEN_URL, form, timeout).catch(() => null);
  const body = response && (await readJson(response));
  if (!response?.ok) {
    throw new ChatGptRequestError(response?.status ?? null, readReason(body));
  }
  const { data: tokens } = TokensSchema.safeParse(body);
  if (!tokens) throw new ChatGptRequestError(response.status, null);
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    idToken: tokens.id_token ?? null,
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    scopes: tokens.scope?.split(" ").filter(Boolean) ?? null,
  };
}

function post(url: string, form: Record<string, string>, timeout: number) {
  return fetch(url, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
    redirect: "error",
  });
}

function readJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

const ReasonSchema = z.string().regex(/^[\w.-]{1,80}$/);
const FailureSchema = z.object({
  error: z.union([
    ReasonSchema,
    z.object({ code: ReasonSchema }).transform(({ code }) => code),
  ]),
});

// Its code only: a description can repeat what was sent.
function readReason(body: unknown): string | null {
  return FailureSchema.safeParse(body).data?.error ?? null;
}
