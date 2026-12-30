import { describe, expect, it } from "vitest";
import { readProviderModels } from "./read-provider-models";

const ids = (...args: Parameters<typeof readProviderModels>) =>
  readProviderModels(...args)?.map(({ id }) => id);

describe("readProviderModels", () => {
  it("reads OpenAI's list, the newest first, without what cannot talk", () => {
    const body = {
      object: "list",
      data: [
        { id: "gpt-5-mini", created: 1 },
        { id: "gpt-6.1-terra", created: 3 },
        { id: "gpt-6.1-terra-2026-10-02", created: 3 },
        { id: "gpt-realtime-3", created: 4 },
        { id: "gpt-image-3", created: 5 },
        { id: "text-embedding-3-large", created: 2 },
        { id: "whisper-1", created: 1 },
      ],
    };
    expect(readProviderModels("openai", body)).toEqual([
      { id: "gpt-6.1-terra", name: "gpt-6.1-terra" },
      { id: "gpt-5-mini", name: "gpt-5-mini" },
    ]);
  });

  it("reads what a ChatGPT plan lists, in OpenAI's order", () => {
    const body = {
      models: [
        {
          slug: "gpt-6.2-sol",
          display_name: "GPT-6.2 Sol",
          visibility: "list",
        },
        { slug: "gpt-6.1-inner", display_name: "Inner", visibility: "hide" },
        { slug: "gpt-6.1-terra", display_name: "GPT-6.1", visibility: "list" },
      ],
    };
    expect(readProviderModels("openai", body)).toEqual([
      { id: "gpt-6.2-sol", name: "GPT-6.2 Sol" },
      { id: "gpt-6.1-terra", name: "GPT-6.1" },
    ]);
  });

  it("reads Gemini's names, and leaves out what does not generate text", () => {
    const talks = ["generateContent", "countTokens"];
    const body = {
      models: [
        {
          name: "models/gemini-helium",
          displayName: "Gemini Helium",
          supportedGenerationMethods: talks,
        },
        {
          name: "models/gemini-helium-tts",
          displayName: "Gemini Helium TTS",
          supportedGenerationMethods: talks,
        },
        {
          name: "models/gemini-vectors",
          supportedGenerationMethods: ["embedContent"],
        },
      ],
    };
    expect(readProviderModels("google", body)).toEqual([
      { id: "gemini-helium", name: "Gemini Helium" },
    ]);
  });

  it.each([
    ["groq", { id: "off", active: false }],
    ["together", { id: "org/pictures", type: "image" }],
    ["fireworks", { id: "accounts/f/models/base", supports_tools: false }],
    ["mistral", { id: "old", deprecation: "2026-11-30" }],
    ["mistral", { id: "fill", capabilities: { function_calling: false } }],
    ["openrouter", { id: "a/no-tools", supported_parameters: ["seed"] }],
    [
      "openrouter",
      { id: "a/draws", architecture: { output_modalities: ["image", "text"] } },
    ],
  ] as const)(
    "leaves out what %s says cannot do the work: %j",
    (provider, entry) => {
      const talks = { id: "org/talks" };
      expect(ids(provider, { data: [entry, talks] })).toEqual(["org/talks"]);
    },
  );

  it("reads a bare list, as Together AI sends it", () => {
    const entry = { id: "zai-org/GLM-5.3-Flash", type: "chat" };
    expect(
      ids("together", [{ ...entry, display_name: "GLM 5.3 Flash" }]),
    ).toEqual(["zai-org/GLM-5.3-Flash"]);
  });

  it("takes every model at an address of one's own", () => {
    const body = { data: [{ id: "my-live-model" }, { id: "a b" }, null, 1] };
    expect(ids("custom", body)).toEqual(["my-live-model"]);
  });

  it.each([null, "no", {}, { data: "no" }, { error: { message: "no" } }])(
    "finds no list in %j",
    (body) => {
      expect(readProviderModels("openai", body)).toBeNull();
    },
  );
});
