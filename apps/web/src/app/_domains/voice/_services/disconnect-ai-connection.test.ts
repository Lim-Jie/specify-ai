import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import {
  connectionRow,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { disconnectAiConnection } from "./disconnect-ai-connection";

type Input = Parameters<typeof disconnectAiConnection>[0];
type Db = NonNullable<Parameters<typeof disconnectAiConnection>[1]>;

const person = { organizationId: "org_1", userId: "user_1" };
const openAiKey: Input = { ...person, kind: "api_key", provider: "openai" };
const chatGpt: Input = { ...person, kind: "subscription", provider: "openai" };
const openai = vi.fn<typeof fetch>();

const run = ({ db }: ReturnType<typeof makeAssistantDb>, input: Input) =>
  disconnectAiConnection(input, db as unknown as Db);

const signedIn = () =>
  makeAssistantDb({
    connections: [
      connectionRow("subscription", "openai"),
      connectionRow("api_key", "openai"),
    ],
    organization: { aiConnectionInUse: "subscription:openai" },
    chatGpt: {
      clientId: "oaiapp_1",
      email: "ada@acme.test",
      accessToken: aiKeyCipher.encrypt("access"),
      refreshToken: aiKeyCipher.encrypt("refresh"),
      accessTokenExpiresAt: new Date(),
    },
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", openai);
  openai.mockResolvedValue(new Response(null, { status: 200 }));
});

afterEach(() => {
  openai.mockReset();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("disconnectAiConnection", () => {
  it("forgets a key, and leaves the choice open when it was in use", async () => {
    const store = makeAssistantDb({
      connections: [
        connectionRow("api_key", "openai"),
        connectionRow("api_key", "mistral"),
      ],
      organization: { aiConnectionInUse: "api_key:openai" },
    });
    await run(store, openAiKey);
    expect(store.state.connections).toMatchObject([{ provider: "mistral" }]);
    expect(store.state.organization.aiConnectionInUse).toBeNull();
    expect(openai).not.toHaveBeenCalled();
  });

  it("leaves what is in use alone when another one goes", async () => {
    const store = signedIn();
    await run(store, openAiKey);
    expect(store.state.organization.aiConnectionInUse).toBe(
      "subscription:openai",
    );
    expect(store.state.chatGpt?.accessToken).not.toBeNull();
  });

  it("keeps Claude's sign-in out until it is chosen again", async () => {
    const store = makeAssistantDb();
    await run(store, { ...chatGpt, provider: "anthropic" });
    expect(store.state.organization.claudeSubscriptionRemovedAt).toBeInstanceOf(
      Date,
    );
  });

  it("ends the ChatGPT session, and remembers only the account", async () => {
    const store = signedIn();
    expect(await run(store, chatGpt)).toMatchObject({ isSessionEnded: true });
    const [url, init] = openai.mock.calls[0] ?? [];
    expect(url).toBe("https://auth.openai.com/api/accounts/oauth/revoke");
    expect(Object.fromEntries(init?.body as URLSearchParams)).toEqual({
      token: "refresh",
      token_type_hint: "refresh_token",
      client_id: "oaiapp_1",
    });
    expect(store.state.chatGpt).toEqual({
      clientId: "oaiapp_1",
      email: "ada@acme.test",
      accessToken: null,
      refreshToken: null,
      accessTokenExpiresAt: null,
    });
    expect(store.state.connections).toMatchObject([{ kind: "api_key" }]);
  });

  it("tries an outage again, then signs out here and says so", async () => {
    openai.mockResolvedValue(new Response(null, { status: 503 }));
    const store = signedIn();
    const result = run(store, chatGpt);
    await vi.runAllTimersAsync();
    expect(await result).toMatchObject({ isSessionEnded: false });
    expect(openai).toHaveBeenCalledTimes(3);
    expect(store.state.chatGpt?.refreshToken).toBeNull();
  });

  it("signs out here when the token cannot be read any more", async () => {
    const store = signedIn();
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    expect(await run(store, chatGpt)).toMatchObject({ isSessionEnded: false });
    expect(store.state.chatGpt?.accessToken).toBeNull();
  });

  it.each(["member", null])("refuses the role %s", async (role) => {
    const store = signedIn();
    store.state.role = role;
    await expect(run(store, chatGpt)).rejects.toThrow(ForbiddenError);
    expect(openai).not.toHaveBeenCalled();
    expect(store.state.connections).toHaveLength(2);
  });
});
