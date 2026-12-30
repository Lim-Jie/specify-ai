import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { makeAssistantDb } from "../../_helpers/assistant-db-test-double";
import {
  hashAttemptState,
  makeCodeChallenge,
} from "../../_helpers/oauth-attempt";
import { aiKeyCipher } from "../ai-key-crypto";
import { createChatGptSignIn } from "./create-chatgpt-sign-in";
import { CreateChatGptSignInSchema } from "./create-chatgpt-sign-in.schema";

type Input = Parameters<typeof createChatGptSignIn>[0];
type Db = NonNullable<Parameters<typeof createChatGptSignIn>[1]>;

const input: Input = {
  organizationId: "org_1",
  userId: "user_1",
  returnTo: "/integrations",
  isNewAccount: false,
};
const loopback = vi.fn<typeof fetch>();

async function start(
  { db }: ReturnType<typeof makeAssistantDb>,
  change: Partial<Input> = {},
) {
  const { url } = await createChatGptSignIn(
    { ...input, ...change },
    db as unknown as Db,
  );
  const { origin, pathname, searchParams } = new URL(url);
  return {
    address: `${origin}${pathname}`,
    asked: Object.fromEntries(searchParams),
  };
}

beforeEach(() => {
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", loopback);
  loopback.mockImplementation(() =>
    Promise.resolve(Response.json({ service: "specify" })),
  );
});

afterEach(() => {
  loopback.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createChatGptSignIn", () => {
  it("sends a first account to OpenAI to be registered", async () => {
    const store = makeAssistantDb();
    const { address, asked } = await start(store);
    expect(address).toBe("https://auth.openai.com/api/accounts/authorize");
    expect(asked).toMatchObject({
      client_id: "dynamic_agent_client",
      agent_name_hint: "Specify",
      ext_agent_host_id: expect.stringMatching(/^urn:uuid:[\w-]{36}$/),
      response_type: "code",
      redirect_uri: "http://127.0.0.1:3100/api/chatgpt/callback",
      scope:
        "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct",
      resource: "https://api.openai.com/v1",
      code_challenge_method: "S256",
    });
    expect(asked).not.toHaveProperty("login_hint");
    expect(asked).not.toHaveProperty("prompt");
  });

  it("keeps the attempt without its state, and its verifier encrypted", async () => {
    const store = makeAssistantDb();
    const { asked } = await start(store);
    const [attempt] = store.state.attempts;
    expect(attempt).toMatchObject({
      stateHash: hashAttemptState(asked.state ?? ""),
      organizationId: "org_1",
      userId: "user_1",
      nonce: asked.nonce,
      clientId: null,
      redirectUri: asked.redirect_uri,
      returnTo: "/integrations",
    });
    expect(JSON.stringify(attempt)).not.toContain(asked.state);
    const verifier = aiKeyCipher.decrypt(String(attempt?.codeVerifier));
    expect(makeCodeChallenge(verifier)).toBe(asked.code_challenge);
    expect(String(attempt?.codeVerifier)).not.toContain(verifier);
  });

  it("goes on with the account that signed in before", async () => {
    const chatGpt = {
      clientId: "oaiapp_1",
      email: "ada@acme.test",
      scopes: ["openid"],
    };
    const { asked } = await start(makeAssistantDb({ chatGpt }));
    expect(asked).toMatchObject({
      client_id: "oaiapp_1",
      login_hint: "ada@acme.test",
      // It was left out the last time.
      prompt: "consent",
    });
    expect(asked).not.toHaveProperty("agent_name_hint");

    const other = await start(makeAssistantDb({ chatGpt }), {
      isNewAccount: true,
    });
    expect(other.asked.client_id).toBe("dynamic_agent_client");
    expect(other.asked).not.toHaveProperty("login_hint");
  });

  it("names this installation the same way each time", async () => {
    const store = makeAssistantDb();
    const [first, second] = [await start(store), await start(store)];
    expect(second.asked.ext_agent_host_id).toBe(first.asked.ext_agent_host_id);
    expect(second.asked.state).not.toBe(first.asked.state);
  });

  it("clears attempts that ran out", async () => {
    const store = makeAssistantDb({
      attempts: [{ stateHash: "old", expiresAt: new Date(0) }],
    });
    await start(store);
    expect(store.state.attempts).toHaveLength(1);
    expect(store.state.attempts[0]).not.toMatchObject({ stateHash: "old" });
  });

  it.each([
    ["nothing", () => Promise.reject(new TypeError("fetch failed"))],
    ["another program", () => Promise.resolve(Response.json({ ok: true }))],
  ])("sends nobody away while 127.0.0.1 answers %s", async (_name, answer) => {
    loopback.mockImplementation(answer);
    const store = makeAssistantDb();
    await expect(start(store)).rejects.toThrow("http://127.0.0.1:3100");
    expect(store.state.attempts).toEqual([]);
  });

  it.each(["member", null])("refuses the role %s", async (role) => {
    await expect(start(makeAssistantDb({ role }))).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("refuses a server, and an instance that cannot keep a token", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");
    await expect(start(makeAssistantDb())).rejects.toThrow(
      "Set VOICE_TOKEN_ENCRYPTION_KEY",
    );
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    await expect(start(makeAssistantDb())).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(loopback).not.toHaveBeenCalled();
  });
});

describe("CreateChatGptSignInSchema", () => {
  const { userId: _userId, ...form } = input;
  const isAccepted = (returnTo: string) =>
    CreateChatGptSignInSchema.safeParse({ ...form, returnTo }).success;

  it.each(["/", "/integrations", "/console?project=a%20b&tab=1"])(
    "comes back to %s",
    (returnTo) => expect(isAccepted(returnTo)).toBe(true),
  );

  it.each([
    "",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/\n/evil.test",
    "integrations",
    "javascript:alert(1)",
  ])("never goes to %j", (returnTo) => {
    expect(isAccepted(returnTo)).toBe(false);
  });
});
