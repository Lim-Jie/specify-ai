import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { modelsApiResponse } from "../_helpers/models-api-test-double";
import { anthropicKeyCipher } from "./anthropic-key-crypto";
import { getVoiceModels } from "./get-voice-models";

type Db = NonNullable<Parameters<typeof getVoiceModels>[1]>;

const OPUS = { id: "claude-opus-5-5", name: "Opus 5.5" };
const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };

const claude = vi.fn<typeof fetch>();
let organizations = 0;

function ask({ settings = null as object | null, hasApiKey = false } = {}) {
  const apiKey = hasApiKey
    ? { ciphertext: anthropicKeyCipher.encrypt("sk-ant-api03-a-key") }
    : null;
  // One that no other test has asked for: what Claude lists is kept.
  organizations += 1;
  const db = {
    voiceSettings: { findUnique: vi.fn().mockResolvedValue(settings) },
    anthropicApiKey: { findUnique: vi.fn().mockResolvedValue(apiKey) },
    organization: { findUnique: vi.fn().mockResolvedValue(null) },
  } as unknown as Db;
  return getVoiceModels({ organizationId: `org_${organizations}` }, db);
}

beforeEach(() => {
  // A local instance, as `pnpm dev:all` runs it.
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", claude);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getVoiceModels", () => {
  it("offers what the Organization's own key can use, before all else", async () => {
    claude.mockResolvedValue(modelsApiResponse([OPUS, HAIKU]));
    const models = await ask({
      settings: {
        model: OPUS.id,
        agentModels: { subscription: [], server: [] },
      },
      hasApiKey: true,
    });
    expect(models).toEqual({
      status: "ready",
      models: [OPUS, HAIKU],
      defaultModel: OPUS.id,
    });
  });

  it("has the default only while Claude does not answer", async () => {
    claude.mockRejectedValue(new TypeError("fetch failed"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await ask({ hasApiKey: true })).toEqual({
      status: "unavailable",
      models: [OPUS],
      defaultModel: OPUS.id,
    });
  });

  it("offers what the agent said of the subscription on a local instance", async () => {
    const agentModels = { subscription: [HAIKU], server: [OPUS] };
    expect(await ask({ settings: { model: HAIKU.id, agentModels } })).toEqual({
      status: "ready",
      models: [HAIKU],
      defaultModel: HAIKU.id,
    });
  });

  it("offers what the agent said of its own key on a server", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    const agentModels = { subscription: [HAIKU], server: [OPUS] };
    expect(
      await ask({ settings: { model: OPUS.id, agentModels } }),
    ).toMatchObject({ status: "ready", models: [OPUS] });
  });

  it.each([
    ["not_connected", { subscription: [], server: [OPUS] }],
    ["unavailable", { subscription: null, server: [OPUS] }],
    ["unavailable", null],
    ["unavailable", { subscription: [{ id: 1 }], server: [] }],
  ])("is %s when the agent said %j", async (status, agentModels) => {
    expect(
      await ask({ settings: { model: OPUS.id, agentModels } }),
    ).toMatchObject({ status, models: [OPUS] });
  });

  it("keeps the default of the dashboard on a list without it", async () => {
    claude.mockResolvedValue(modelsApiResponse([HAIKU]));
    expect(
      await ask({
        settings: { model: "claude-fable-5-2", agentModels: null },
        hasApiKey: true,
      }),
    ).toMatchObject({
      models: [{ id: "claude-fable-5-2", name: "Fable 5.2" }, HAIKU],
      defaultModel: "claude-fable-5-2",
    });
  });
});
