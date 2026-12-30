import { describe, expect, it } from "vitest";

import { readConfig } from "./config.js";

const ENV = {
  LIVEKIT_URL: "ws://localhost:7880",
  LIVEKIT_API_KEY: "devkey",
  LIVEKIT_API_SECRET: "secret",
  WEB_INTERNAL_URL: "http://web.internal:3000/",
  VOICE_SERVICE_SECRET: "shared",
  VOICE_DATA_DIR: "/data",
};

describe("readConfig", () => {
  it("speaks by itself, and listens only once it was told with what", () => {
    const config = readConfig(ENV);
    expect(config.stt.provider).toBeNull();
    expect(config.tts.provider).toBe("local");
    expect(config.port).toBe(3102);
    expect(config.web.url).toBe("http://web.internal:3000");
  });

  it("takes an empty variable as not set", () => {
    const config = readConfig({
      ...ENV,
      STT_PROVIDER: "",
      VOICE_AGENT_PORT: "",
      ANTHROPIC_API_KEY: "",
    });
    expect(config.stt.provider).toBeNull();
    expect(config.port).toBe(3102);
    expect(config.anthropicApiKey).toBeUndefined();
  });

  it("allows the local Claude sign-in only outside production", () => {
    expect(readConfig(ENV).canUseLocalLogin).toBe(true);
    expect(
      readConfig({ ...ENV, NODE_ENV: "development" }).canUseLocalLogin,
    ).toBe(true);
    expect(
      readConfig({ ...ENV, NODE_ENV: "production" }).canUseLocalLogin,
    ).toBe(false);
  });

  it("listens with Soniox as soon as its key is set", () => {
    const { stt, soniox } = readConfig({
      ...ENV,
      STT_PROVIDER: "",
      SONIOX_API_KEY: "key",
      SONIOX_STT_MODEL: "",
      SONIOX_LANGUAGE_HINTS: "",
      SONIOX_BASE_URL: "",
    });
    expect(stt.provider).toBe("soniox");
    expect(soniox).toEqual({
      model: "stt-rt-v6",
      languageHints: ["en"],
      enableAgentTextInput: true,
      baseUrl: "wss://stt-rt.soniox.com/transcribe-websocket",
    });
  });

  it("sends the voice to the Soniox host of the project's region", () => {
    const eu = "wss://stt-rt.eu.soniox.com/transcribe-websocket";
    const env = { ...ENV, SONIOX_API_KEY: "key", SONIOX_BASE_URL: eu };
    expect(readConfig(env).soniox.baseUrl).toBe(eu);
    expect(() =>
      readConfig({ ...env, SONIOX_BASE_URL: "https://stt-rt.eu.soniox.com" }),
    ).toThrow(/SONIOX_BASE_URL/);
  });

  it("tells the assistant's words only to a model that takes them", () => {
    const { soniox } = readConfig({ ...ENV, SONIOX_STT_MODEL: "stt-rt-v5" });
    expect(soniox.enableAgentTextInput).toBe(false);
  });

  it("keeps to the provider that was chosen, whatever keys are set", () => {
    const env = { ...ENV, STT_PROVIDER: "local", SONIOX_API_KEY: "key" };
    expect(readConfig(env).stt.provider).toBe("local");
  });

  it("takes an empty Soniox key for none", () => {
    const config = readConfig({ ...ENV, SONIOX_API_KEY: "" });
    expect(config.stt.provider).toBeNull();
    expect(() =>
      readConfig({ ...ENV, STT_PROVIDER: "soniox", SONIOX_API_KEY: "" }),
    ).toThrow('SONIOX_API_KEY: needed because STT_PROVIDER is "soniox"');
  });

  it("does not listen with a key that may be there for the voice", () => {
    const env = { ...ENV, OPENAI_API_KEY: "key", TTS_PROVIDER: "openai" };
    expect(readConfig(env).stt.provider).toBeNull();
  });

  it("reads a list of languages", () => {
    const env = { ...ENV, SONIOX_LANGUAGE_HINTS: "en, ms," };
    expect(readConfig(env).soniox.languageHints).toEqual(["en", "ms"]);
  });

  it("names every variable that is missing", () => {
    const read = () => readConfig({ ...ENV, LIVEKIT_URL: undefined });
    expect(read).toThrow(/LIVEKIT_URL/);
    expect(() => readConfig({})).toThrow(/VOICE_SERVICE_SECRET/);
  });

  it("asks for the key of the chosen provider only", () => {
    const env = { ...ENV, TTS_PROVIDER: "cartesia" };
    expect(() => readConfig(env)).toThrow(
      'CARTESIA_API_KEY: needed because TTS_PROVIDER is "cartesia"',
    );
    const withKey = readConfig({ ...env, CARTESIA_API_KEY: "key" });
    expect(withKey.tts.provider).toBe("cartesia");
  });

  it("refuses an unknown provider", () => {
    expect(() => readConfig({ ...ENV, STT_PROVIDER: "whisper" })).toThrow(
      /STT_PROVIDER/,
    );
  });

  it("never repeats a secret in its message", () => {
    const read = () => readConfig({ ...ENV, LIVEKIT_URL: "http://wrong" });
    expect(read).toThrow(/LIVEKIT_URL/);
    expect(read).not.toThrow(/shared|devkey/);
  });
});
