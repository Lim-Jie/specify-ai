import { initializeLogger } from "@livekit/agents";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { readConfig } from "../config.js";
import { MeteredStt } from "./metered-stt.js";

const ENV = {
  LIVEKIT_URL: "ws://localhost:7880",
  LIVEKIT_API_KEY: "devkey",
  LIVEKIT_API_SECRET: "secret",
  WEB_INTERNAL_URL: "http://web.internal:3000",
  VOICE_SERVICE_SECRET: "shared",
  SONIOX_API_KEY: "soniox-key",
  DEEPGRAM_API_KEY: "deepgram-key",
  OPENAI_API_KEY: "openai-key",
};

vi.mock("@livekit/agents-plugin-soniox", { spy: true });

const listening = {
  microphone: { isLive: true, onChange: () => () => undefined },
  onFailure: () => undefined,
};

beforeAll(() => {
  initializeLogger({ pretty: false, level: "silent" });
  // The plugins read their key when they load, which is after this.
  for (const [name, value] of Object.entries(ENV)) vi.stubEnv(name, value);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("chooseEars", () => {
  const key = { provider: "deepgram", apiKey: "theirs", region: null } as const;

  it("listens with the Organization's key before its own", async () => {
    const { chooseEars } = await import("./speech-providers.js");
    const own = readConfig({ ...ENV, STT_PROVIDER: "local" });
    expect(chooseEars(key, own)).toEqual({ provider: "deepgram", key });
    expect(chooseEars(null, own)).toEqual({ provider: "local", key: null });
  });

  it("does not listen at all without either", async () => {
    const { chooseEars } = await import("./speech-providers.js");
    const none = readConfig({ ...ENV, SONIOX_API_KEY: "" });
    expect(chooseEars(null, none)).toBeNull();
    expect(chooseEars(undefined, none)).toBeNull();
  });
});

describe("createStt", () => {
  it.each([
    ["eu", "wss://stt-rt.eu.soniox.com/transcribe-websocket"],
    [null, "wss://stt-rt.soniox.com/transcribe-websocket"],
  ] as const)(
    "sends the voice to the Soniox host in %s",
    async (region, url) => {
      const { createStt } = await import("./speech-providers.js");
      const soniox = await import("@livekit/agents-plugin-soniox");
      const made = vi.spyOn(soniox, "STT");
      createStt({
        ears: {
          provider: "soniox",
          key: { provider: "soniox", apiKey: "theirs", region },
        },
        config: readConfig({
          ...ENV,
          SONIOX_BASE_URL: "wss://stt-rt.jp.soniox.com/transcribe-websocket",
        }),
        models: undefined as never,
        projectName: "Shop",
        listening,
      });
      expect(made).toHaveBeenLastCalledWith(
        expect.objectContaining({ apiKey: "theirs", baseUrl: url }),
      );
    },
  );

  it.each(["soniox", "deepgram", "openai"] as const)(
    "keeps the conversation going when %s fails",
    async (provider) => {
      const { createStt } = await import("./speech-providers.js");
      const recogniser = createStt({
        ears: { provider, key: null },
        config: readConfig({ ...ENV, STT_PROVIDER: provider }),
        models: undefined as never,
        projectName: "Shop",
        listening,
      });
      expect(recogniser).toBeInstanceOf(MeteredStt);
    },
  );
});
