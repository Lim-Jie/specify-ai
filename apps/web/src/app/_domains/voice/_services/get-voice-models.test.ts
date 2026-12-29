import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { modelsApiResponse } from "../_helpers/models-api-test-double";
import {
  connectionRow,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { getVoiceModels } from "./get-voice-models";

type Db = NonNullable<Parameters<typeof getVoiceModels>[1]>;

const OPUS = { id: "claude-opus-5-5", name: "Opus 5.5" };
const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };

const claude = vi.fn<typeof fetch>();
let organizations = 0;

type State = Parameters<typeof makeAssistantDb>[0];

function askAbout(state: State, isClaudeOnly?: boolean) {
  // One that no other test has asked for: what a provider lists is kept.
  organizations += 1;
  return getVoiceModels(
    { organizationId: `org_${organizations}`, isClaudeOnly },
    makeAssistantDb(state).db as unknown as Db,
  );
}

const keyRow = (provider: string, model: string | null = null) =>
  connectionRow("api_key", provider, {
    ciphertext: aiKeyCipher.encrypt("a-key"),
    model,
  });

const ask = ({
  settings = null as Record<string, unknown> | null,
  hasApiKey = false,
} = {}) =>
  askAbout({ settings, connections: hasApiKey ? [keyRow("anthropic")] : [] });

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

  describe("on another provider than Claude", () => {
    const listOf = (...ids: string[]) =>
      Response.json({ data: ids.map((id) => ({ id })) });

    it("offers what its key can use, with the model picked for it", async () => {
      claude.mockResolvedValue(listOf("gpt-6.1-terra", "gpt-5-mini"));
      const connections = [keyRow("openai", "gpt-5-mini")];
      expect(await askAbout({ connections })).toEqual({
        status: "ready",
        models: [
          { id: "gpt-6.1-terra", name: "gpt-6.1-terra" },
          { id: "gpt-5-mini", name: "gpt-5-mini" },
        ],
        defaultModel: "gpt-5-mini",
      });
    });

    it("offers a Reviewer the picked model alone out of a catalogue", async () => {
      const ids = Array.from({ length: 41 }, (_, n) => `maker/model-${n}`);
      claude.mockResolvedValue(listOf(...ids));
      const connections = [keyRow("openrouter", "maker/model-7")];
      const { models } = await askAbout({ connections });
      expect(models).toEqual([{ id: "maker/model-7", name: "maker/model-7" }]);
    });

    it("goes on with its own model while the provider does not answer", async () => {
      claude.mockRejectedValue(new TypeError("fetch failed"));
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const connections = [keyRow("groq", "openai/gpt-oss-120b")];
      expect(await askAbout({ connections })).toMatchObject({
        status: "unavailable",
        defaultModel: "openai/gpt-oss-120b",
      });
    });

    it("offers what the agent said of the Grok sign-in", async () => {
      const grok = [{ id: "grok-4.3", name: "Grok 4.3" }];
      expect(
        await askAbout({
          connections: [connectionRow("subscription", "xai")],
          settings: { agentModels: { subscription: [], server: [], grok } },
        }),
      ).toEqual({ status: "ready", models: grok, defaultModel: "grok-4.3" });
    });

    it("offers what a ChatGPT plan lists, by its token", async () => {
      claude.mockResolvedValue(
        Response.json({
          models: [
            { slug: "gpt-6.2-sol", display_name: "Sol", visibility: "list" },
          ],
        }),
      );
      const models = await askAbout({
        connections: [connectionRow("subscription", "openai")],
        chatGpt: {
          clientId: "oaiapp_1",
          accessToken: aiKeyCipher.encrypt("a-token"),
          accessTokenExpiresAt: new Date(Date.now() + 3_600_000),
          scopes: ["chatgpt.tokens.use.direct"],
        },
      });
      expect(models.models).toEqual([{ id: "gpt-6.2-sol", name: "Sol" }]);
      const [, init] = claude.mock.calls.at(-1) ?? [];
      expect(new Headers(init?.headers).get("authorization")).toBe(
        "Bearer a-token",
      );
    });

    it("is not connected once ChatGPT signed out", async () => {
      expect(
        await askAbout({
          connections: [connectionRow("subscription", "openai")],
          chatGpt: { clientId: "oaiapp_1", accessToken: null },
        }),
      ).toMatchObject({ status: "not_connected" });
    });

    it("still tells an admin Claude's own models", async () => {
      claude.mockResolvedValue(modelsApiResponse([OPUS, HAIKU]));
      const connections = [keyRow("anthropic"), keyRow("openai", "gpt-6.1")];
      const organization = { aiConnectionInUse: "api_key:openai" };
      expect(await askAbout({ connections, organization }, true)).toEqual({
        status: "ready",
        models: [OPUS, HAIKU],
        defaultModel: OPUS.id,
      });
    });
  });
});
