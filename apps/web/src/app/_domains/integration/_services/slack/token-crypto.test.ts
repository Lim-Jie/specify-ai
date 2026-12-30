import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  decryptSlackToken,
  encryptSlackToken,
  isSlackTokenReadable,
  isSlackTokenStorageConfigured,
} from "./token-crypto";

const SLACK_KEY = "SLACK_TOKEN_ENCRYPTION_KEY";
const SHARED_KEY = "VOICE_TOKEN_ENCRYPTION_KEY";
const TOKEN = "xoxb-1-2-made-up";

function setKeys({ slack = "", shared = "" }) {
  vi.stubEnv(SLACK_KEY, slack);
  vi.stubEnv(SHARED_KEY, shared);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  setKeys({});
});
afterEach(() => vi.unstubAllEnvs());

describe("the encryption of a Slack token", () => {
  it.each([
    { name: "its own key", keys: { slack: "a".repeat(64) } },
    { name: "the shared key alone", keys: { shared: "b".repeat(64) } },
  ])("stores and reads a token with $name", ({ keys }) => {
    setKeys(keys);

    const stored = encryptSlackToken(TOKEN);

    expect(stored).not.toContain(TOKEN);
    expect(decryptSlackToken(stored)).toBe(TOKEN);
  });

  it("prefers its own key when both are set", () => {
    setKeys({ slack: "a".repeat(64), shared: "b".repeat(64) });
    const stored = encryptSlackToken(TOKEN);

    setKeys({ slack: "a".repeat(64) });

    expect(decryptSlackToken(stored)).toBe(TOKEN);
  });

  it("still reads a token stored before the server had a key for Slack", () => {
    setKeys({ shared: "b".repeat(64) });
    const stored = encryptSlackToken(TOKEN);

    setKeys({ slack: "a".repeat(64), shared: "b".repeat(64) });

    expect(decryptSlackToken(stored)).toBe(TOKEN);
  });

  it("says that a token is lost once its key is gone or changed", () => {
    setKeys({ shared: "b".repeat(64) });
    const stored = encryptSlackToken(TOKEN);
    expect(isSlackTokenReadable(stored)).toBe(true);

    setKeys({ shared: "c".repeat(64) });
    expect(isSlackTokenReadable(stored)).toBe(false);

    setKeys({});
    expect(isSlackTokenReadable(stored)).toBe(false);
  });

  it.each([
    { keys: {}, isConfigured: false },
    { keys: { shared: "too short" }, isConfigured: false },
    { keys: { shared: "b".repeat(64) }, isConfigured: true },
    { keys: { slack: "a".repeat(64) }, isConfigured: true },
  ])(
    "can store a token with $keys: $isConfigured",
    ({ keys, isConfigured }) => {
      setKeys(keys);

      expect(isSlackTokenStorageConfigured()).toBe(isConfigured);
    },
  );

  it("does not start the cloud without its own key", async () => {
    setKeys({ shared: "b".repeat(64) });
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    vi.resetModules();

    await expect(import("./token-crypto")).rejects.toThrow(SLACK_KEY);
  });
});
