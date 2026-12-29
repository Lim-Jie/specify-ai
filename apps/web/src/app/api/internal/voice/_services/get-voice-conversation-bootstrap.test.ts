import {
  connectionRow,
  makeAssistantDb,
} from "@/app/_domains/voice/_helpers/assistant-db-test-double";
import { aiKeyCipher } from "@/app/_domains/voice/_services/ai-key-crypto";
import { NotFoundError } from "@/server/errors/domain-errors";
import { ConversationBootstrapSchema } from "@workspace/voice-protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getVoiceConversationBootstrap } from "./get-voice-conversation-bootstrap";

type Db = NonNullable<Parameters<typeof getVoiceConversationBootstrap>[1]>;
type State = Parameters<typeof makeAssistantDb>[0];

const KEY = "sk-ant-api03-a-key-WXYZ";
const input = { conversationId: "conversation_1" };
const conversation = {
  id: "conversation_1",
  claudeSessionId: null,
  project: {
    id: "project_1",
    name: "Shop",
    siteUrl: "https://shop.test",
    organizationId: "org_1",
  },
  reviewer: { name: "Dana" },
};
const comment = {
  comment: "Larger title",
  pageUrl: "https://shop.test/",
  status: "new",
  requestType: "not-a-type",
};
// The latest first, as the database gives them.
const messages = [
  { role: "assistant", text: "A larger title. Done." },
  { role: "user", text: "Make the title larger." },
];

const keyRow = (provider: string, key: string, model: string | null = null) =>
  connectionRow("api_key", provider, {
    ciphertext: aiKeyCipher.encrypt(key),
    model,
  });

type Stored = { found?: object | null; lastModel?: string | null };

function run(
  state: State = {},
  { found = conversation, lastModel = null }: Stored = {},
) {
  const find = (value: unknown) => () => Promise.resolve(value);
  const db = {
    ...makeAssistantDb(state).db,
    voiceConversation: { findUnique: find(found) },
    voiceMessage: { findMany: find([...messages]) },
    voiceUsage: {
      count: find(0),
      findFirst: find(lastModel && { model: lastModel }),
    },
    usageSettings: { findUnique: find(null) },
    feedback: { findMany: find([comment]) },
  };
  return getVoiceConversationBootstrap(input, db as unknown as Db);
}

describe("getVoiceConversationBootstrap", () => {
  beforeEach(() => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
    // A local instance, as `pnpm dev:all` runs it.
    vi.stubEnv("BASE_URL", "http://localhost:3100");
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
    // No provider says what a key can use.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("refuses an unknown conversation", async () => {
    await expect(run({}, { found: null })).rejects.toThrow(NotFoundError);
  });

  it("starts from the defaults, on the sign-in of this computer", async () => {
    const bootstrap = await run();
    expect(bootstrap).toMatchObject({
      project: { id: "project_1", name: "Shop", siteUrl: "https://shop.test" },
      reviewerName: "Dana",
      model: "claude-opus-5-5",
      effort: "low",
      ai: { kind: "subscription", provider: "anthropic" },
      speech: null,
      anthropicApiKey: null,
      claudeSubscription: true,
      allowance: { allowed: true, reason: null },
      recentComments: [{ comment: "Larger title", requestType: null }],
    });
    // The Organization is how the key is found, not what the agent is told.
    expect(bootstrap.project).not.toHaveProperty("organizationId");
    expect(() => ConversationBootstrapSchema.parse(bootstrap)).not.toThrow();
  });

  it("tells what was said before, oldest first", async () => {
    expect((await run()).history).toEqual([
      { role: "user", text: "Make the title larger." },
      { role: "assistant", text: "A larger title. Done." },
    ]);
  });

  it("goes on with a Claude session that holds all that was said", async () => {
    const found = { ...conversation, claudeSessionId: "session_1" };
    for (const lastModel of [null, "claude-haiku-5-5"]) {
      expect(await run({}, { found, lastModel })).toMatchObject({
        claudeSessionId: "session_1",
      });
    }
  });

  it("starts a new one once another provider answered since", async () => {
    // Claude, then another provider, then Claude again.
    const found = { ...conversation, claudeSessionId: "session_1" };
    const bootstrap = await run({}, { found, lastModel: "gpt-6.1-terra" });
    expect(bootstrap).toMatchObject({
      ai: { provider: "anthropic" },
      claudeSessionId: null,
    });
    expect(bootstrap.history).toHaveLength(messages.length);
  });

  it("tells the agent what the User can switch to", async () => {
    const haiku = { id: "claude-haiku-5-5", name: "Haiku 5.5" };
    const settings = {
      model: "claude-sonnet-5-5",
      agentModels: { subscription: [haiku], server: [] },
    };
    expect(await run({ settings })).toMatchObject({
      model: "claude-sonnet-5-5",
      offeredModels: ["claude-sonnet-5-5", "claude-haiku-5-5"],
    });
  });

  it("gives the agent the keys of the Project's own Organization", async () => {
    const bootstrap = await run({
      settings: { model: "claude-sonnet-5-5", effort: "medium" },
      connections: [keyRow("anthropic", KEY)],
      speechKey: {
        provider: "soniox",
        region: "eu",
        ciphertext: aiKeyCipher.encrypt("a-speech-key"),
      },
    });
    expect(bootstrap).toMatchObject({
      model: "claude-sonnet-5-5",
      ai: { kind: "api_key", provider: "anthropic", apiKey: KEY },
      speech: { provider: "soniox", apiKey: "a-speech-key", region: "eu" },
      anthropicApiKey: KEY,
      claudeSubscription: false,
    });
  });

  it("starts on the model of whichever provider is in use", async () => {
    const connections = [
      keyRow("anthropic", KEY),
      keyRow("mistral", "a-key", "mistral-large-3"),
    ];
    const organization = { aiConnectionInUse: "api_key:mistral" };
    expect(await run({ connections, organization })).toMatchObject({
      model: "mistral-large-3",
      ai: { kind: "api_key", provider: "mistral", apiKey: "a-key" },
      // An older agent, which knows Claude alone, gets nothing to run on.
      anthropicApiKey: null,
      claudeSubscription: false,
    });
  });

  it("fails on a key it cannot read, rather than answering with none", async () => {
    const connections = [keyRow("anthropic", KEY)];
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    await expect(run({ connections })).rejects.toThrow();
  });

  it("keeps the subscription out once the Organization removed it", async () => {
    const organization = {
      claudeSubscriptionRemovedAt: new Date("2026-12-22"),
    };
    expect(await run({ organization })).toMatchObject({
      ai: null,
      anthropicApiKey: null,
      claudeSubscription: false,
    });
  });

  it("never offers a subscription to a server", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    expect(await run()).toMatchObject({ ai: null, claudeSubscription: false });
  });
});
