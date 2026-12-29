import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  decryptToken,
  encryptToken,
  isTokenStorageConfigured,
} from "./token-crypto";

const OWN = "a".repeat(64);
const SHARED = "b".repeat(64);

function setKeys(own: string, shared: string) {
  vi.stubEnv("LINEAR_TOKEN_ENCRYPTION_KEY", own);
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", shared);
}

describe("Linear token cipher", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false"));
  afterEach(() => vi.unstubAllEnvs());

  it("encrypts with the shared key when Linear has none of its own", () => {
    setKeys("", SHARED);

    const stored = encryptToken("secret-token");

    expect(stored).not.toContain("secret-token");
    expect(decryptToken(stored)).toBe("secret-token");
  });

  it("still reads a token stored under the shared key once Linear has its own", () => {
    setKeys("", SHARED);
    const stored = encryptToken("secret-token");

    setKeys(OWN, SHARED);

    expect(decryptToken(stored)).toBe("secret-token");
  });

  it("prefers Linear's own key for what it stores", () => {
    setKeys(OWN, SHARED);
    const stored = encryptToken("secret-token");

    setKeys(OWN, "");
    expect(decryptToken(stored)).toBe("secret-token");

    setKeys("", SHARED);
    expect(() => decryptToken(stored)).toThrow();
  });

  it("names both settings when neither is set", () => {
    setKeys("", "");

    expect(isTokenStorageConfigured()).toBe(false);
    expect(() => encryptToken("secret-token")).toThrow(
      "Set LINEAR_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY",
    );
  });

  it("does not fall back to the shared key when Linear's own is malformed", () => {
    setKeys("abcd", SHARED);

    expect(isTokenStorageConfigured()).toBe(false);
    expect(() => encryptToken("secret-token")).toThrow(
      "LINEAR_TOKEN_ENCRYPTION_KEY must decode to 32 bytes",
    );
  });

  it("fails at start-up on the cloud without Linear's own key", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    setKeys("", SHARED);

    await expect(import("./token-crypto")).rejects.toThrow(
      "LINEAR_TOKEN_ENCRYPTION_KEY is not set",
    );
  });
});
