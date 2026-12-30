import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getJiraConnectionOptions } =
  await import("./get-jira-connection-options");

type Db = NonNullable<Parameters<typeof getJiraConnectionOptions>[1]>;

const readOptions = (role: string | null = "owner") =>
  getJiraConnectionOptions({ headers: new Headers(), userId: "user_1" }, {
    member: { findFirst: vi.fn().mockResolvedValue(role && { role }) },
  } as unknown as Db);

beforeEach(() => {
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("JIRA_CLIENT_ID", "");
  vi.stubEnv("JIRA_CLIENT_SECRET", "");
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "b".repeat(64));
});
afterEach(() => vi.unstubAllEnvs());

describe("getJiraConnectionOptions", () => {
  it("offers only the API token while OAuth is not set up", async () => {
    vi.stubEnv("JIRA_CLIENT_ID", "client-id");

    await expect(readOptions()).resolves.toEqual({
      canConnect: true,
      acceptsOAuth: false,
      acceptsApiToken: true,
      storageProblem: null,
    });
  });

  it("offers OAuth alone on the cloud", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    vi.stubEnv("JIRA_CLIENT_ID", "client-id");
    vi.stubEnv("JIRA_CLIENT_SECRET", "client-secret");

    await expect(readOptions()).resolves.toMatchObject({
      acceptsOAuth: true,
      acceptsApiToken: false,
    });
  });

  it("tells only those who can connect what the server lacks", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(readOptions("admin")).resolves.toMatchObject({
      canConnect: true,
      storageProblem: expect.stringContaining("VOICE_TOKEN_ENCRYPTION_KEY"),
    });
    await expect(readOptions("member")).resolves.toMatchObject({
      canConnect: false,
      storageProblem: null,
    });
  });

  it("refuses a person outside the organization", async () => {
    await expect(readOptions(null)).rejects.toThrow("Access denied.");
  });
});
