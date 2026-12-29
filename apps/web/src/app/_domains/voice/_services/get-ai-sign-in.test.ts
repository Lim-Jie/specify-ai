import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import {
  connectionRow,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { getAiSignIn } from "./get-ai-sign-in";

type Db = NonNullable<Parameters<typeof getAiSignIn>[1]>;

const KEY = "a-key-WXYZ";
const EXPIRES_AT = new Date("2026-12-30T11:00:00.000Z");

const ask = (state: Parameters<typeof makeAssistantDb>[0]) =>
  getAiSignIn(
    { organizationId: "org_1" },
    makeAssistantDb(state).db as unknown as Db,
  );

const keyRow = (provider: string, more = {}) =>
  connectionRow("api_key", provider, {
    ciphertext: aiKeyCipher.encrypt(KEY),
    ...more,
  });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-30T10:00:00.000Z") });
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  // A local instance, as `pnpm dev:all` runs it.
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("getAiSignIn", () => {
  it("gives the key in use, not another one", async () => {
    const connections = [keyRow("anthropic"), keyRow("openai")];
    const organization = { aiConnectionInUse: "api_key:openai" };
    expect(await ask({ connections, organization })).toEqual({
      kind: "api_key",
      provider: "openai",
      apiKey: KEY,
      baseUrl: null,
    });
  });

  it("gives an address of one's own, which may ask for no key", async () => {
    const baseUrl = "http://localhost:11434/v1";
    const connections = [keyRow("custom", { ciphertext: null, baseUrl })];
    expect(await ask({ connections })).toEqual({
      kind: "api_key",
      provider: "custom",
      apiKey: null,
      baseUrl,
    });
  });

  it("fails on a key it cannot read, rather than leaving it out", async () => {
    const connections = [keyRow("mistral")];
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    await expect(ask({ connections })).rejects.toThrow();
  });

  it("gives ChatGPT's token and its end", async () => {
    const chatGpt = {
      clientId: "oaiapp_1",
      accessToken: aiKeyCipher.encrypt("a-token"),
      accessTokenExpiresAt: EXPIRES_AT,
      scopes: ["chatgpt.tokens.use.direct"],
    };
    const connections = [connectionRow("subscription", "openai")];
    expect(await ask({ connections, chatGpt })).toEqual({
      kind: "subscription",
      provider: "openai",
      accessToken: "a-token",
      expiresAt: EXPIRES_AT.toISOString(),
    });
  });

  it("keeps ChatGPT in its place once it is signed out, without a token", async () => {
    const signedOut = {
      kind: "subscription",
      provider: "openai",
      accessToken: null,
      expiresAt: null,
    };
    // Beside a key that works: it must not be billed instead.
    const connections = [
      connectionRow("subscription", "openai"),
      keyRow("openai"),
    ];
    const organization = { aiConnectionInUse: "subscription:openai" };
    const chatGpt = { clientId: "oaiapp_1", accessToken: null };
    expect(await ask({ connections, organization, chatGpt })).toEqual(
      signedOut,
    );
    expect(await ask({ connections, organization })).toEqual(signedOut);
  });

  it("names the plans whose sign-in stays with a program", async () => {
    const nothing = { accessToken: null, expiresAt: null };
    expect(await ask({})).toEqual({
      kind: "subscription",
      provider: "anthropic",
      ...nothing,
    });
    const connections = [connectionRow("subscription", "xai")];
    expect(await ask({ connections })).toEqual({
      kind: "subscription",
      provider: "xai",
      ...nothing,
    });
  });

  it("gives a server nothing but its keys", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    const connections = [
      connectionRow("subscription", "openai"),
      connectionRow("subscription", "xai"),
      keyRow("custom", { baseUrl: "http://10.0.0.1/v1" }),
    ];
    expect(await ask({ connections })).toBeNull();
  });
});
