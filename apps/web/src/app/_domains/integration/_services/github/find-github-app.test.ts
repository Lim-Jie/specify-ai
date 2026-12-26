import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findGitHubApp } from "./find-github-app";
import { encryptGitHubAppSecrets } from "./github-app-crypto";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type Db = NonNullable<Parameters<typeof findGitHubApp>[0]>;

const SETTING_NAMES = [
  "GITHUB_APP_ID",
  "GITHUB_PRIVATE_KEY",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "GITHUB_WEBHOOK_SECRET",
];

const findUnique = vi.fn();
const db = { gitHubApp: { findUnique } } as unknown as Db;

beforeEach(() => {
  findUnique.mockReset();
  for (const name of SETTING_NAMES) vi.stubEnv(name, "");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  findUnique.mockResolvedValue({
    appId: 7,
    clientId: "Iv1.stored",
    secretsCiphertext: encryptGitHubAppSecrets({
      privateKey: "stored-key",
      clientSecret: "stored-secret",
      webhookSecret: null,
    }),
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("findGitHubApp", () => {
  it("answers null for a server with no App", async () => {
    findUnique.mockResolvedValue(null);
    await expect(findGitHubApp(db)).resolves.toBeNull();
  });

  it("reads the App created from the dashboard", async () => {
    await expect(findGitHubApp(db)).resolves.toEqual({
      appId: "7",
      clientId: "Iv1.stored",
      privateKey: "stored-key",
      clientSecret: "stored-secret",
      webhookSecret: null,
    });
  });

  it("lets the settings win, without completing them from the stored App", async () => {
    vi.stubEnv("GITHUB_APP_ID", "1");
    vi.stubEnv("GITHUB_PRIVATE_KEY", "env-key");

    await expect(findGitHubApp(db)).resolves.toEqual({
      appId: "1",
      privateKey: "env-key",
      clientId: null,
      clientSecret: null,
      webhookSecret: null,
    });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("ignores a stored App on the cloud instance", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");

    await expect(findGitHubApp(db)).resolves.toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it.each(["", "b".repeat(64)])(
    "answers null when the encryption key is %j",
    async (key) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", key);

      await expect(findGitHubApp(db)).resolves.toBeNull();
      expect(error).toHaveBeenCalledOnce();
      error.mockRestore();
    },
  );
});
