import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { makeAssistantDb } from "../../_helpers/assistant-db-test-double";
import { aiKeyCipher } from "../ai-key-crypto";
import { getChatGptAccess } from "./chatgpt-token-access";

type Db = NonNullable<Parameters<typeof getChatGptAccess>[1]>;

const PLAN = "chatgpt.tokens.use.direct";
const openai = vi.fn<typeof fetch>();
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000);

const signedIn = (minutes: number, more: Record<string, unknown> = {}) =>
  makeAssistantDb({
    chatGpt: {
      clientId: "oaiapp_1",
      accessToken: aiKeyCipher.encrypt("access"),
      refreshToken: aiKeyCipher.encrypt("refresh"),
      accessTokenExpiresAt: inMinutes(minutes),
      scopes: ["openid", PLAN],
      ...more,
    },
  });
const read = ({ db }: ReturnType<typeof makeAssistantDb>) =>
  getChatGptAccess({ organizationId: "org_1" }, db as unknown as Db);
const refuseWith = (status: number, body: unknown) =>
  openai.mockImplementation(() =>
    Promise.resolve(Response.json(body, { status })),
  );

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", openai);
  openai.mockImplementation(() =>
    Promise.resolve(
      Response.json({
        access_token: "access-2",
        refresh_token: "refresh-2",
        expires_in: 3600,
      }),
    ),
  );
});

afterEach(() => {
  openai.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getChatGptAccess", () => {
  it("asks for nothing while the token lasts", async () => {
    expect(await read(signedIn(10))).toMatchObject({ accessToken: "access" });
    expect(openai).not.toHaveBeenCalled();
  });

  it("renews one that is about to end, and replaces both tokens", async () => {
    const store = signedIn(4);
    expect(await read(store)).toMatchObject({ accessToken: "access-2" });
    const [url, init] = openai.mock.calls[0] ?? [];
    expect(url).toBe("https://auth.openai.com/api/accounts/oauth/token");
    expect(Object.fromEntries(init?.body as URLSearchParams)).toEqual({
      grant_type: "refresh_token",
      client_id: "oaiapp_1",
      refresh_token: "refresh",
      resource: "https://api.openai.com/v1",
    });
    const { chatGpt } = store.state;
    expect(aiKeyCipher.decrypt(String(chatGpt?.accessToken))).toBe("access-2");
    expect(aiKeyCipher.decrypt(String(chatGpt?.refreshToken))).toBe(
      "refresh-2",
    );
    expect(chatGpt?.scopes).toEqual(["openid", PLAN]);
  });

  it("takes what another request renewed while it waited", async () => {
    const store = signedIn(0);
    const renewed = { ...store.state.chatGpt };
    renewed.accessToken = aiKeyCipher.encrypt("access-3");
    renewed.accessTokenExpiresAt = inMinutes(60);
    const db = { ...store.db, $queryRaw: () => Promise.resolve([renewed]) };
    store.db.$transaction = (run) => run(db);
    expect(await read(store)).toMatchObject({ accessToken: "access-3" });
    expect(openai).not.toHaveBeenCalled();
  });

  it.each(["invalid_grant", "refresh_token_reused", "token_expired"])(
    "is signed out once OpenAI says %s",
    async (error) => {
      refuseWith(400, { error });
      const store = signedIn(0);
      expect(await read(store)).toBeNull();
      expect(store.state.chatGpt).toMatchObject({
        clientId: "oaiapp_1",
        accessToken: null,
        refreshToken: null,
      });
    },
  );

  it("forgets a client that OpenAI no longer knows", async () => {
    refuseWith(401, { error: { code: "invalid_client" } });
    const store = signedIn(0);
    expect(await read(store)).toBeNull();
    expect(store.state.chatGpt).toBeNull();
  });

  it("signs nobody out over an outage", async () => {
    refuseWith(503, {});
    const lasting = signedIn(2);
    expect(await read(lasting)).toMatchObject({ accessToken: "access" });
    const over = signedIn(0);
    await expect(read(over)).rejects.toThrow("answered 503");
    openai.mockRejectedValue(new TypeError("fetch failed"));
    await expect(read(over)).rejects.toThrow("answered nothing");
    expect(over.state.chatGpt?.refreshToken).not.toBeNull();
  });

  it("signs nobody out over a changed encryption key", async () => {
    const store = signedIn(0);
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    await expect(read(store)).rejects.toThrow();
    expect(store.state.chatGpt?.refreshToken).not.toBeNull();
    expect(openai).not.toHaveBeenCalled();
  });

  it("has nothing to give without the plan, or a sign-in", async () => {
    expect(await read(makeAssistantDb())).toBeNull();
    expect(await read(signedIn(10, { scopes: ["openid"] }))).toBeNull();
    expect(await read(signedIn(10, { accessToken: null }))).toBeNull();
    openai.mockResolvedValue(
      Response.json({ access_token: "a", expires_in: 60, scope: "openid" }),
    );
    expect(await read(signedIn(0))).toBeNull();
  });
});
