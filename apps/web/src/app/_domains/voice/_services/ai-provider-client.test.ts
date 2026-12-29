import { AI_PROVIDERS } from "@workspace/voice-protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkSpeechProviderKey,
  fetchProviderModels,
} from "./ai-provider-client";

const KEY = "made-up-key-WXYZ";
const provider = vi.fn<typeof fetch>();

const askWith = (
  name: (typeof AI_PROVIDERS)[number],
  options?: { isCheck: boolean },
) =>
  fetchProviderModels(
    {
      provider: name,
      apiKey: KEY,
      baseUrl: name === "custom" ? "http://localhost:11434/v1/" : null,
    },
    options,
  );

/** Each address that was asked, with the header that carried the key. */
const asked = () =>
  provider.mock.calls.map(([url, init]) => {
    const [name] = [...new Headers(init?.headers)].find(([, value]) =>
      value.includes(KEY),
    ) ?? ["no key"];
    const address = url instanceof Request ? url.url : url.toString();
    return `${address} by ${name}`;
  });

beforeEach(() => {
  vi.stubGlobal("fetch", provider);
  provider.mockImplementation(() =>
    Promise.resolve(Response.json({ data: [{ id: "a-model" }] })),
  );
});

afterEach(() => {
  provider.mockReset();
  vi.unstubAllGlobals();
});

describe("fetchProviderModels", () => {
  it.each([
    ["openai", "https://api.openai.com/v1/models by authorization"],
    [
      "google",
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000 by x-goog-api-key",
    ],
    ["mistral", "https://api.mistral.ai/v1/models by authorization"],
    ["deepseek", "https://api.deepseek.com/models by authorization"],
    ["groq", "https://api.groq.com/openai/v1/models by authorization"],
    ["together", "https://api.together.ai/v1/models by authorization"],
    [
      "fireworks",
      "https://api.fireworks.ai/inference/v1/models by authorization",
    ],
    ["moonshot", "https://api.moonshot.ai/v1/models by authorization"],
    ["zai", "https://api.z.ai/api/paas/v4/models by authorization"],
    ["custom", "http://localhost:11434/v1/models by authorization"],
  ] as const)("asks %s at its own address", async (name, address) => {
    expect(await askWith(name, { isCheck: true })).toEqual({
      failure: null,
      models: [{ id: "a-model", name: "a-model" }],
    });
    expect(asked()).toEqual([address]);
  });

  it.each([
    ["xai", "https://api.x.ai/v1/api-key"],
    ["openrouter", "https://openrouter.ai/api/v1/key"],
  ] as const)("proves a key of %s before its list", async (name, address) => {
    provider.mockResolvedValue(new Response(null, { status: 401 }));
    expect(await askWith(name, { isCheck: true })).toEqual({
      failure: "refused",
      httpStatus: 401,
    });
    expect(asked()).toEqual([`${address} by authorization`]);
  });

  it("follows no redirect, which would take the key elsewhere", async () => {
    for (const name of AI_PROVIDERS) {
      if (name !== "anthropic") await askWith(name, { isCheck: true });
    }
    const inits = provider.mock.calls.map(([, init]) => init?.redirect);
    expect(new Set(inits)).toEqual(new Set(["error"]));
  });

  it.each([
    [400, "refused"],
    [401, "refused"],
    [403, "forbidden"],
    [404, "not_found"],
    [429, "no_answer"],
    [500, "no_answer"],
  ])("tells a %i as %s", async (status, failure) => {
    provider.mockResolvedValue(Response.json({ error: KEY }, { status }));
    expect(await askWith("openai")).toEqual({ failure, httpStatus: status });
    expect(await askWith("anthropic")).toEqual({ failure, httpStatus: status });
  });

  it("learns nothing from an outage", async () => {
    provider.mockRejectedValue(new TypeError("fetch failed"));
    const nothing = { failure: "no_answer", httpStatus: null };
    expect(await askWith("openai")).toEqual(nothing);
    expect(await askWith("anthropic")).toEqual(nothing);
  });

  it("finds no list in another answer", async () => {
    provider.mockResolvedValue(Response.json({ hello: "there" }));
    expect(await askWith("custom")).toMatchObject({ failure: "not_found" });
  });
});

describe("checkSpeechProviderKey", () => {
  it.each([
    ["soniox", "us", "https://api.soniox.com/v1/models"],
    ["soniox", "eu", "https://api.eu.soniox.com/v1/models"],
    ["soniox", "jp", "https://api.jp.soniox.com/v1/models"],
    ["soniox", "in", "https://api.in.soniox.com/v1/models"],
    ["deepgram", null, "https://api.deepgram.com/v1/projects"],
    ["openai", null, "https://api.openai.com/v1/models"],
  ] as const)("asks %s, region %s", async (name, region, address) => {
    const key = { provider: name, apiKey: KEY, region };
    expect(await checkSpeechProviderKey(key)).toBeNull();
    expect(asked()).toEqual([`${address} by authorization`]);
  });

  it("gives Deepgram its key the way it takes one", async () => {
    await checkSpeechProviderKey({
      provider: "deepgram",
      apiKey: KEY,
      region: null,
    });
    const [, init] = provider.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get("authorization")).toBe(
      `Token ${KEY}`,
    );
  });

  it("tells a key that it does not know", async () => {
    provider.mockResolvedValue(new Response(null, { status: 401 }));
    const key = { provider: "soniox", apiKey: KEY, region: "eu" } as const;
    expect(await checkSpeechProviderKey(key)).toMatchObject({
      failure: "refused",
    });
  });
});
