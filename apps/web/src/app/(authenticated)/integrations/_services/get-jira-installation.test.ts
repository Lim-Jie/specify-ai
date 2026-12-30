import { encryptToken } from "@/app/_domains/integration/_services/jira/token-crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));
vi.mock("@/server/inngest", () => ({ inngest: { send: vi.fn() } }));

const { getJiraInstallation } = await import("./get-jira-installation");

type Db = NonNullable<Parameters<typeof getJiraInstallation>[1]>;

const TOKEN = "made-up-api-token";

function readInstallation(role: string | null = "owner") {
  const db = {
    member: { findFirst: vi.fn().mockResolvedValue(role && { role }) },
    jiraInstallation: {
      findUnique: vi.fn().mockResolvedValue({
        id: "installation_1",
        cloudId: "cloud_1",
        siteUrl: "https://acme.atlassian.net",
        siteName: "acme",
        healthState: "connected",
        connectionMethod: "api_token",
        accountEmail: "bot@acme.com",
        accessToken: stored,
        refreshToken: null,
        createdAt: new Date("2026-05-01T00:00:00Z"),
        installedBy: { user: { name: "Aina" } },
        _count: { projectLinks: 2 },
      }),
    },
  } as unknown as Db;
  return getJiraInstallation({ headers: new Headers(), userId: "user_1" }, db);
}

let stored: string;

beforeEach(() => {
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");
  vi.stubEnv("JIRA_WEBHOOK_BASE_URL", "");
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");
  stored = encryptToken(TOKEN);
});
afterEach(() => vi.unstubAllEnvs());

describe("getJiraInstallation", () => {
  it("describes the connection without its token", async () => {
    const installation = await readInstallation();

    expect(installation).toMatchObject({
      connectionMethod: "api_token",
      accountEmail: "bot@acme.com",
      isTokenReadable: true,
      receivesWebhooks: false,
      linkedProjectCount: 2,
    });
    expect(JSON.stringify(installation)).not.toContain(stored);
    expect(JSON.stringify(installation)).not.toContain(TOKEN);
  });

  it("keeps the account from a plain member", async () => {
    await expect(readInstallation("member")).resolves.toMatchObject({
      accountEmail: null,
    });
  });

  it("says when the encryption key of the server has changed", async () => {
    vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "c".repeat(64));

    await expect(readInstallation()).resolves.toMatchObject({
      isTokenReadable: false,
    });
  });

  it("refuses a person outside the organization", async () => {
    await expect(readInstallation(null)).rejects.toThrow("Access denied.");
  });
});
