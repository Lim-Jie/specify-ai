import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import {
  connectionRow,
  makeAssistantDb,
} from "../../_helpers/assistant-db-test-double";
import { makeIdToken, makeJwks } from "../../_helpers/id-token-test-double";
import { hashAttemptState } from "../../_helpers/oauth-attempt";
import { aiKeyCipher } from "../ai-key-crypto";
import { completeChatGptSignIn } from "./complete-chatgpt-sign-in";

type Db = NonNullable<Parameters<typeof completeChatGptSignIn>[1]>;
type State = Parameters<typeof makeAssistantDb>[0];

const AUTH = "https://auth.openai.com";
const PLAN = "chatgpt.tokens.use.direct";

/** What OpenAI answers at each address, which a test can change. */
const USUAL = {
  tokens: {} as Record<string, unknown>,
  tokenStatus: 200,
  claims: {} as Record<string, unknown>,
  models: ["gpt-6.1-mini", "gpt-6.1"],
  modelsStatus: 200,
};
const openai = { ...USUAL };
const calls: { url: string; form: Record<string, string> }[] = [];

function answer(url: string) {
  if (url === `${AUTH}/.well-known/jwks.json`) return makeJwks();
  if (url === `${AUTH}/api/accounts/oauth/revoke`) return {};
  if (url === "https://api.openai.com/v1/models") {
    return { data: openai.models.map((id) => ({ id })) };
  }
  return {
    access_token: "access",
    refresh_token: "refresh",
    expires_in: 3600,
    scope: `openid ${PLAN}`,
    id_token: makeIdToken({
      payload: {
        iss: AUTH,
        aud: "oaiapp_1",
        exp: Date.now() / 1000 + 3600,
        nonce: "a-nonce",
        sub: "user-1",
        email: "ada@acme.test",
        ...openai.claims,
      },
    }),
    ...openai.tokens,
  };
}

const makeStore = ({ attempts, ...state }: NonNullable<State> = {}) =>
  makeAssistantDb({
    attempts: attempts ?? [
      {
        stateHash: hashAttemptState("a-state"),
        expiresAt: new Date(Date.now() + 60_000),
        organizationId: "org_1",
        userId: "user_1",
        nonce: "a-nonce",
        codeVerifier: aiKeyCipher.encrypt("a-verifier"),
        clientId: null,
        redirectUri: "http://127.0.0.1:3100/api/chatgpt/callback",
        returnTo: "/console",
      },
    ],
    ...state,
  });

function comeBack(
  { db }: ReturnType<typeof makeAssistantDb>,
  params: Record<string, string | null> = {},
  userId: string | null = "user_1",
) {
  const search = new URLSearchParams();
  const all: Record<string, string | null> = {
    state: "a-state",
    code: "a-code",
    client_id: "oaiapp_1",
    iss: AUTH,
    ...params,
  };
  for (const [name, value] of Object.entries(all)) {
    if (value !== null) search.set(name, value);
  }
  return completeChatGptSignIn({ params: search, userId }, db as unknown as Db);
}

const knownAccount = (more: Record<string, unknown> = {}) => ({
  clientId: "oaiapp_1",
  subject: "user-1",
  email: "ada@acme.test",
  scopes: ["openid", PLAN],
  refreshToken: aiKeyCipher.encrypt("old-refresh"),
  ...more,
});

const isRevoked = () => calls.some(({ url }) => url.endsWith("/oauth/revoke"));

beforeEach(() => {
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  Object.assign(openai, USUAL);
  calls.length = 0;
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    const { body } = init ?? {};
    const form =
      body instanceof URLSearchParams ? Object.fromEntries(body) : {};
    calls.push({ url, form });
    const statuses: Record<string, number> = {
      [`${AUTH}/api/accounts/oauth/token`]: openai.tokenStatus,
      "https://api.openai.com/v1/models": openai.modelsStatus,
    };
    const status = statuses[url] ?? 200;
    return Promise.resolve(Response.json(answer(url), { status }));
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("completeChatGptSignIn", () => {
  it("connects a first account, and puts it in use", async () => {
    const store = makeStore();
    expect(await comeBack(store)).toEqual({
      outcome: "welcome",
      returnTo: "/console",
    });
    expect(calls[0]).toEqual({
      url: `${AUTH}/api/accounts/oauth/token`,
      form: {
        grant_type: "authorization_code",
        client_id: "oaiapp_1",
        code: "a-code",
        code_verifier: "a-verifier",
        redirect_uri: "http://127.0.0.1:3100/api/chatgpt/callback",
        resource: "https://api.openai.com/v1",
      },
    });
    const { chatGpt, connections, organization } = store.state;
    expect(chatGpt).toMatchObject({
      clientId: "oaiapp_1",
      subject: "user-1",
      email: "ada@acme.test",
      scopes: ["openid", PLAN],
    });
    expect(aiKeyCipher.decrypt(String(chatGpt?.accessToken))).toBe("access");
    expect(aiKeyCipher.decrypt(String(chatGpt?.refreshToken))).toBe("refresh");
    expect(connections).toMatchObject([
      { kind: "subscription", provider: "openai", model: expect.any(String) },
    ]);
    expect(organization.aiConnectionInUse).toBe("subscription:openai");
  });

  it("works once", async () => {
    const store = makeStore();
    await comeBack(store);
    expect(await comeBack(store)).toMatchObject({ outcome: "expired" });
    expect(await comeBack(store, { state: null })).toMatchObject({
      outcome: "expired",
    });
  });

  it.each([null, "user_2"])(
    "leaves an attempt to whoever started it, not to %s",
    async (userId) => {
      const store = makeStore();
      expect(await comeBack(store, {}, userId)).toEqual({
        outcome: "failed",
        returnTo: null,
      });
      expect(calls).toEqual([]);
      expect(await comeBack(store)).toMatchObject({ outcome: "welcome" });
    },
  );

  it("does not take an attempt that ran out", async () => {
    const store = makeStore();
    Object.assign(store.state.attempts[0] ?? {}, { expiresAt: new Date(0) });
    expect(await comeBack(store)).toMatchObject({ outcome: "expired" });
    expect(calls).toEqual([]);
  });

  it("refuses somebody who lost the right meanwhile, and a server", async () => {
    const store = makeStore({ role: "member" });
    expect(await comeBack(store)).toMatchObject({ outcome: "forbidden" });
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    expect(await comeBack(makeStore())).toMatchObject({ outcome: "forbidden" });
    expect(calls).toEqual([]);
  });

  it("says that the person declined", async () => {
    const params = { error: "access_denied", code: null };
    expect(await comeBack(makeStore(), params)).toMatchObject({
      outcome: "declined",
    });
    expect(calls).toEqual([]);
  });

  it.each([
    ["another error", { error: "server_error" }],
    ["no code", { code: null }],
    ["no id of a client", { client_id: null }],
    ["the shared id", { client_id: "dynamic_agent_client" }],
    ["an odd id", { client_id: "a b" }],
    ["another issuer", { iss: "https://evil.test" }],
  ])("exchanges nothing with %s", async (_name, params) => {
    const store = makeStore();
    expect(await comeBack(store, params)).toMatchObject({ outcome: "failed" });
    expect(calls).toEqual([]);
    expect(store.state.chatGpt).toBeNull();
  });

  it("stores nothing from a token that is not for this attempt", async () => {
    openai.claims = { nonce: "another" };
    const store = makeStore();
    expect(await comeBack(store)).toMatchObject({ outcome: "failed" });
    expect(store.state.chatGpt).toBeNull();
  });

  it("stores nothing when OpenAI refuses the code, and logs no secret", async () => {
    openai.tokenStatus = 400;
    openai.tokens = { error: "invalid_grant", error_description: "a-code" };
    const store = makeStore();
    expect(await comeBack(store)).toMatchObject({ outcome: "failed" });
    expect(store.state.chatGpt).toBeNull();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      "[chatgpt] OpenAI's sign-in answered 400 (invalid_grant).",
    );
  });

  it("does not run on a plan that the person kept to themselves", async () => {
    openai.tokens = { scope: "openid" };
    const store = makeStore({
      connections: [connectionRow("subscription", "openai")],
    });
    expect(await comeBack(store)).toMatchObject({ outcome: "no_plan" });
    expect(store.state.connections).toEqual([]);
    expect(store.state.organization).toEqual({});
    expect(store.state.chatGpt).toMatchObject({ scopes: ["openid"] });
  });

  it("keeps to the account that this connection is for", async () => {
    openai.claims = { sub: "user-2" };
    const chatGpt = knownAccount();
    const store = makeStore({ chatGpt });
    Object.assign(store.state.attempts[0] ?? {}, { clientId: "oaiapp_1" });
    expect(await comeBack(store)).toMatchObject({ outcome: "other_account" });
    expect(store.state.chatGpt).toEqual(chatGpt);
  });

  it("goes on with a known account, without a second welcome", async () => {
    const store = makeStore({ chatGpt: knownAccount() });
    Object.assign(store.state.attempts[0] ?? {}, { clientId: "oaiapp_1" });
    expect(await comeBack(store, { client_id: null })).toMatchObject({
      outcome: "connected",
    });
    expect(isRevoked()).toBe(false);
  });

  it.each([
    ["keeps the picked model", {}, "gpt-6.1"],
    ["keeps it when OpenAI lists none", { modelsStatus: 503 }, "gpt-6.1"],
    [
      "replaces one that is no longer offered",
      { models: ["gpt-6.1-mini"] },
      "gpt-6.1-mini",
    ],
  ])("%s when the same account signs in again", async (_name, now, model) => {
    Object.assign(openai, now);
    const store = makeStore({
      chatGpt: knownAccount(),
      connections: [
        connectionRow("subscription", "openai", { model: "gpt-6.1" }),
      ],
    });
    Object.assign(store.state.attempts[0] ?? {}, { clientId: "oaiapp_1" });
    expect(await comeBack(store)).toMatchObject({ outcome: "connected" });
    expect(store.state.connections).toMatchObject([{ model }]);
  });

  it("refuses an answer for another client than was asked", async () => {
    const store = makeStore({ chatGpt: knownAccount() });
    Object.assign(store.state.attempts[0] ?? {}, { clientId: "oaiapp_0" });
    expect(await comeBack(store)).toMatchObject({ outcome: "failed" });
    expect(calls).toEqual([]);
  });

  it("ends the session of an account that another one replaces", async () => {
    const chatGpt = knownAccount({ clientId: "oaiapp_0", subject: "user-0" });
    const store = makeStore({ chatGpt });
    expect(await comeBack(store)).toMatchObject({ outcome: "welcome" });
    expect(calls.at(-1)).toMatchObject({
      url: `${AUTH}/api/accounts/oauth/revoke`,
      form: { token: "old-refresh", client_id: "oaiapp_0" },
    });
    expect(store.state.chatGpt).toMatchObject({ clientId: "oaiapp_1" });
  });
});
