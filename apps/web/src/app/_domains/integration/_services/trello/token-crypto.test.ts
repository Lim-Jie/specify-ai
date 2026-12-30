import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TRELLO_KEY = "a".repeat(64);
const SHARED_KEY = "b".repeat(64);

function serverKeys({ trello = "", shared = "" }) {
  vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", trello);
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", shared);
}

const loadCrypto = () => import("./token-crypto");

describe("the Trello token cipher", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    { case: "its dedicated key", keys: { trello: TRELLO_KEY } },
    { case: "the shared key", keys: { shared: SHARED_KEY } },
  ])("round-trips a token with $case alone", async ({ keys }) => {
    serverKeys(keys);
    const { decryptToken, encryptToken } = await loadCrypto();

    const stored = encryptToken("secret-token");

    expect(stored).not.toContain("secret-token");
    expect(decryptToken(stored)).toBe("secret-token");
  });

  it("still reads a token stored with the shared key once the dedicated key is set", async () => {
    serverKeys({ shared: SHARED_KEY });
    const { decryptToken, encryptToken } = await loadCrypto();
    const stored = encryptToken("secret-token");

    serverKeys({ trello: TRELLO_KEY, shared: SHARED_KEY });

    expect(decryptToken(stored)).toBe("secret-token");
  });

  it("encrypts with the dedicated key when both are set", async () => {
    serverKeys({ trello: TRELLO_KEY, shared: SHARED_KEY });
    const { decryptToken, encryptToken } = await loadCrypto();
    const stored = encryptToken("secret-token");

    serverKeys({ trello: TRELLO_KEY });
    expect(decryptToken(stored)).toBe("secret-token");

    serverKeys({ shared: SHARED_KEY });
    expect(() => decryptToken(stored)).toThrow("cannot be read");
  });

  it("names the variables to set when the server has neither key", async () => {
    serverKeys({});
    const { encryptToken, isTrelloTokenStorageConfigured } = await loadCrypto();

    expect(isTrelloTokenStorageConfigured()).toBe(false);
    expect(() => encryptToken("secret-token")).toThrow(
      "Set VOICE_TOKEN_ENCRYPTION_KEY or TRELLO_TOKEN_ENCRYPTION_KEY",
    );
  });

  it("refuses a malformed dedicated key rather than using the other one", async () => {
    serverKeys({ trello: "abcd", shared: SHARED_KEY });
    const { encryptToken, isTrelloTokenStorageConfigured } = await loadCrypto();

    expect(isTrelloTokenStorageConfigured()).toBe(false);
    expect(() => encryptToken("secret-token")).toThrow(
      "TRELLO_TOKEN_ENCRYPTION_KEY must decode to 32 bytes",
    );
  });

  it("stops the cloud at start-up without the dedicated key", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    serverKeys({ shared: SHARED_KEY });

    await expect(loadCrypto()).rejects.toThrow(
      "TRELLO_TOKEN_ENCRYPTION_KEY is not set",
    );
  });
});
