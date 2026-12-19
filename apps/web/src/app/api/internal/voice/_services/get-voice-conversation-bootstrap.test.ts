import { claudeTokenCipher } from "@/app/_domains/voice/_services/claude-token-crypto";
import { NotFoundError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getVoiceConversationBootstrap } from "./get-voice-conversation-bootstrap";

type Db = NonNullable<Parameters<typeof getVoiceConversationBootstrap>[1]>;

const TOKEN = "sk-ant-oat01-a-token-WXYZ";
const input = { conversationId: "conversation_1" };
const conversation = {
  id: "conversation_1",
  claudeSessionId: null,
  project: { id: "project_1", name: "Shop", domain: "shop.test" },
  reviewer: { name: "Dana" },
};

function fakeDb({
  found = conversation as object | null,
  settings = null as object | null,
} = {}) {
  return {
    voiceConversation: { findUnique: vi.fn().mockResolvedValue(found) },
    voiceSettings: { findUnique: vi.fn().mockResolvedValue(settings) },
    voiceUsage: { count: vi.fn().mockResolvedValue(0) },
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
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses an unknown conversation", async () => {
    await expect(
      getVoiceConversationBootstrap(input, fakeDb({ found: null })),
    ).rejects.toThrow(NotFoundError);
  });

  it("starts from the defaults, without a token", async () => {
    expect(await getVoiceConversationBootstrap(input, fakeDb())).toMatchObject({
      reviewerName: "Dana",
      model: "claude-opus-5-5",
      effort: "low",
      claudeToken: null,
      allowance: { allowed: true, reason: null },
      recentComments: [{ comment: "Larger title", requestType: null }],
    });
  });

  it("gives the agent the stored token", async () => {
    const settings = {
      model: "claude-sonnet-5-5",
      effort: "medium",
      claudeTokenCiphertext: claudeTokenCipher.encrypt(TOKEN),
    };
    expect(
      await getVoiceConversationBootstrap(input, fakeDb({ settings })),
    ).toMatchObject({ model: "claude-sonnet-5-5", claudeToken: TOKEN });
  });

  it("fails on a token it cannot read, rather than answering with none", async () => {
    const settings = {
      model: "claude-opus-5-5",
      effort: "low",
      claudeTokenCiphertext: claudeTokenCipher.encrypt(TOKEN),
    };
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    await expect(
      getVoiceConversationBootstrap(input, fakeDb({ settings })),
    ).rejects.toThrow();
  });
});
