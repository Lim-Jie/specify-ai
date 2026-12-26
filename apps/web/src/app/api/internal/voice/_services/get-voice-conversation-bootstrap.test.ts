import { anthropicKeyCipher } from "@/app/_domains/voice/_services/anthropic-key-crypto";
import { NotFoundError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getVoiceConversationBootstrap } from "./get-voice-conversation-bootstrap";

type Db = NonNullable<Parameters<typeof getVoiceConversationBootstrap>[1]>;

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

function fakeDb({
  found = conversation as object | null,
  settings = null as object | null,
  apiKey = null as object | null,
  subscriptionRemovedAt = null as Date | null,
} = {}) {
  return {
    voiceConversation: { findUnique: vi.fn().mockResolvedValue(found) },
    voiceSettings: { findUnique: vi.fn().mockResolvedValue(settings) },
    anthropicApiKey: { findUnique: vi.fn().mockResolvedValue(apiKey) },
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        claudeSubscriptionRemovedAt: subscriptionRemovedAt,
      }),
    },
    voiceUsage: { count: vi.fn().mockResolvedValue(0) },
    usageSettings: { findUnique: vi.fn().mockResolvedValue(null) },
    feedback: {
      findMany: vi.fn().mockResolvedValue([
        {
          comment: "Larger title",
          pageUrl: "https://shop.test/",
          status: "new",
          requestType: "not-a-type",
        },
      ]),
    },
  } as unknown as Db;
}

describe("getVoiceConversationBootstrap", () => {
  beforeEach(() => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
    // A local instance, as `pnpm dev:all` runs it.
    vi.stubEnv("BASE_URL", "http://localhost:3100");
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("refuses an unknown conversation", async () => {
    await expect(
      getVoiceConversationBootstrap(input, fakeDb({ found: null })),
    ).rejects.toThrow(NotFoundError);
  });

  it("starts from the defaults, without a key", async () => {
    const bootstrap = await getVoiceConversationBootstrap(input, fakeDb());
    expect(bootstrap).toMatchObject({
      project: {
        id: "project_1",
        name: "Shop",
        siteUrl: "https://shop.test",
      },
      reviewerName: "Dana",
      model: "claude-opus-5-5",
      effort: "low",
      anthropicApiKey: null,
      claudeSubscription: true,
      allowance: { allowed: true, reason: null },
      recentComments: [{ comment: "Larger title", requestType: null }],
    });
    // The Organization is how the key is found, not what the agent is told.
    expect(bootstrap.project).not.toHaveProperty("organizationId");
  });

  it("tells the agent what the User can switch to", async () => {
    const haiku = { id: "claude-haiku-5-5", name: "Haiku 5.5" };
    const db = fakeDb({
      settings: {
        model: "claude-sonnet-5-5",
        agentModels: { subscription: [haiku], server: [] },
      },
    });
    expect(await getVoiceConversationBootstrap(input, db)).toMatchObject({
      model: "claude-sonnet-5-5",
      offeredModels: ["claude-sonnet-5-5", "claude-haiku-5-5"],
    });
  });

  it("gives the agent the key of the Project's own Organization", async () => {
    // Claude does not say what this key can use.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const db = fakeDb({
      settings: { model: "claude-sonnet-5-5", effort: "medium" },
      apiKey: { ciphertext: anthropicKeyCipher.encrypt(KEY) },
    });
    expect(await getVoiceConversationBootstrap(input, db)).toMatchObject({
      model: "claude-sonnet-5-5",
      anthropicApiKey: KEY,
      claudeSubscription: false,
    });
    expect(db.anthropicApiKey.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: "org_1" } }),
    );
  });

  it("fails on a key it cannot read, rather than answering with none", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const apiKey = { ciphertext: anthropicKeyCipher.encrypt(KEY) };
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    await expect(
      getVoiceConversationBootstrap(input, fakeDb({ apiKey })),
    ).rejects.toThrow();
  });

  it("keeps the subscription out once the Organization removed it", async () => {
    const db = fakeDb({ subscriptionRemovedAt: new Date("2026-12-22") });
    expect(await getVoiceConversationBootstrap(input, db)).toMatchObject({
      anthropicApiKey: null,
      claudeSubscription: false,
    });
  });

  it("never offers the subscription to a server", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    expect(await getVoiceConversationBootstrap(input, fakeDb())).toMatchObject({
      claudeSubscription: false,
    });
  });
});
