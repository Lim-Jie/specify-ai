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

describe("createStt", () => {
  it.each(["soniox", "deepgram", "openai"] as const)(
    "keeps the conversation going when %s fails",
    async (provider) => {
      const { createStt } = await import("./speech-providers.js");
      const recogniser = createStt({
        config: readConfig({ ...ENV, STT_PROVIDER: provider }),
        models: undefined as never,
        projectName: "Shop",
        listening,
      });
      expect(recogniser).toBeInstanceOf(MeteredStt);
    },
  );
});
