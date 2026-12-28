import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getGitHubAppStatus } = await import("./get-github-app-status");

type Db = NonNullable<Parameters<typeof getGitHubAppStatus>[1]>;

const CHOICES = [
  {
    key: "key_1",
    installationId: 42,
    login: "acme",
    type: "User",
    avatarUrl: null,
  },
];

type Caller = { role?: string; serverRole?: string | null };

function readStatus({ role = "owner", serverRole = null }: Caller = {}) {
  const db = {
    member: {
      findFirst: vi
        .fn()
        .mockResolvedValue({ role, user: { role: serverRole } }),
    },
    gitHubApp: { findUnique: vi.fn().mockResolvedValue(null) },
    gitHubInstallation: { count: vi.fn().mockResolvedValue(2) },
    verification: {
      findFirst: vi.fn().mockResolvedValue({ value: JSON.stringify(CHOICES) }),
    },
  } as unknown as Db;
  return getGitHubAppStatus({ headers: new Headers(), userId: "user_1" }, db);
}

const SETTINGS = {
  GITHUB_APP_ID: "7",
  GITHUB_PRIVATE_KEY: "private-key",
  GITHUB_CLIENT_ID: "Iv1.client",
  GITHUB_CLIENT_SECRET: "client-secret",
  GITHUB_WEBHOOK_SECRET: "webhook-secret",
};

function stubSettings(settings: Partial<typeof SETTINGS>) {
  for (const name of Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]) {
    vi.stubEnv(name, settings[name] ?? "");
  }
}

beforeEach(() => {
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  stubSettings({});
});
afterEach(() => vi.unstubAllEnvs());

describe("getGitHubAppStatus", () => {
  it("offers the server's administrator to create the missing App", async () => {
    await expect(readStatus({ serverRole: "admin" })).resolves.toEqual({
      isReady: false,
      canConnect: true,
      receivesUpdates: false,
      choices: [],
      setUp: { from: "dashboard", canStore: true, connectedOrganizations: 2 },
    });
  });

  it("offers it to no one else, an organization owner included", async () => {
    await expect(readStatus()).resolves.toMatchObject({ setUp: null });
  });

  it("offers it to no one on the cloud instance", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");

    await expect(readStatus({ serverRole: "admin" })).resolves.toMatchObject({
      isReady: false,
      setUp: null,
    });
  });

  it("names the settings still missing to the administrator", async () => {
    stubSettings({ GITHUB_APP_ID: "7", GITHUB_PRIVATE_KEY: "private-key" });

    await expect(readStatus({ serverRole: "admin" })).resolves.toMatchObject({
      isReady: false,
      setUp: {
        from: "settings",
        missingSettings: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
      },
    });
  });

  it("lists the accounts to choose from, and carries no secret", async () => {
    stubSettings(SETTINGS);

    const status = await readStatus({ serverRole: "admin" });

    expect(status).toMatchObject({
      isReady: true,
      receivesUpdates: true,
      choices: CHOICES,
    });
    expect(JSON.stringify(status)).not.toMatch(/-secret|private-key|Iv1/);
  });

  it("lists none to a member who cannot connect", async () => {
    stubSettings(SETTINGS);

    await expect(readStatus({ role: "member" })).resolves.toMatchObject({
      canConnect: false,
      choices: [],
    });
  });

  it("says no update arrives on an address GitHub cannot reach", async () => {
    stubSettings(SETTINGS);
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

    await expect(readStatus()).resolves.toMatchObject({
      isReady: true,
      receivesUpdates: false,
    });
  });

  it("refuses someone outside the organization", async () => {
    const db = {
      member: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as Db;

    await expect(
      getGitHubAppStatus({ headers: new Headers(), userId: "user_1" }, db),
    ).rejects.toThrow(ForbiddenError);
  });
});
