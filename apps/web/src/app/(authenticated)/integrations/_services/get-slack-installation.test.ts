import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getFullOrganization = vi.fn();

vi.mock("@/server/auth", () => ({
  auth: { api: { getFullOrganization } },
}));

const { getSlackInstallation } = await import("./get-slack-installation");
const { encryptSlackToken } =
  await import("@/app/_domains/integration/_services/slack/token-crypto");

type FakeDb = NonNullable<Parameters<typeof getSlackInstallation>[1]>;

function fakeDb(
  membership: { id: string; role?: string } | null,
  installation: object | null = null,
) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    slackInstallation: { findUnique: vi.fn().mockResolvedValue(installation) },
  } as unknown as FakeDb;
}

function installationRow(columns: object = {}) {
  return {
    slackTeamName: "Acme",
    connectionMethod: "bot_token",
    healthState: "connected",
    healthIssue: null,
    botToken: encryptSlackToken("xoxb-1-2-made-up"),
    installedBy: { user: { name: "Ada" } },
    createdAt: new Date("2026-12-30T00:00:00Z"),
    _count: { projectLinks: 2 },
    ...columns,
  };
}

const input = { headers: new Headers(), userId: "user_1" };

describe("getSlackInstallation", () => {
  beforeEach(() => {
    getFullOrganization.mockReset();
    getFullOrganization.mockResolvedValue({ id: "org_1" });
    vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses a session with no active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    await expect(
      getSlackInstallation(input, fakeDb({ id: "member_1" })),
    ).rejects.toThrow(new BadRequestError("No active organization."));
  });

  it("refuses a caller who is not a member of the organization", async () => {
    await expect(getSlackInstallation(input, fakeDb(null))).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
  });

  it("reads the installation for a plain member, without requiring a role", async () => {
    const db = fakeDb({ id: "member_1" });

    await expect(getSlackInstallation(input, db)).resolves.toBeNull();
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: { organizationId: "org_1", userId: "user_1" },
    });
  });

  it("says how the workspace is connected, and never gives the token", async () => {
    await expect(
      getSlackInstallation(
        input,
        fakeDb({ id: "member_1", role: "owner" }, installationRow()),
      ),
    ).resolves.toEqual({
      teamName: "Acme",
      connectionMethod: "bot_token",
      needsReconnect: false,
      healthIssue: null,
      installedByName: "Ada",
      createdAt: new Date("2026-12-30T00:00:00Z"),
      linkedProjects: 2,
      canManage: true,
    });
  });

  it("asks to reconnect once Slack refused the token", async () => {
    const row = installationRow({
      healthState: "reconnect_required",
      healthIssue: "token_revoked",
    });

    await expect(
      getSlackInstallation(input, fakeDb({ id: "member_1" }, row)),
    ).resolves.toMatchObject({
      needsReconnect: true,
      healthIssue: "token_revoked",
      canManage: false,
    });
  });

  it("asks to reconnect once the server can no longer read the token", async () => {
    const row = installationRow();
    vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "b".repeat(64));

    await expect(
      getSlackInstallation(input, fakeDb({ id: "member_1" }, row)),
    ).resolves.toMatchObject({
      needsReconnect: true,
      healthIssue: "unreadable_token",
    });
  });
});
