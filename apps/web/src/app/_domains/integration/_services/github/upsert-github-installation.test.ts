import { describe, expect, it, vi } from "vitest";
import { upsertGitHubInstallation } from "./upsert-github-installation";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type Db = NonNullable<Parameters<typeof upsertGitHubInstallation>[1]>;

function fakeDb(
  recorded: { id: string; installationId: number; organizationId: string }[],
) {
  return {
    gitHubInstallation: {
      findMany: vi.fn().mockResolvedValue(recorded),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
}

function connect(db: ReturnType<typeof fakeDb>) {
  return upsertGitHubInstallation(
    {
      organizationId: "org_1",
      installedById: "member_1",
      account: {
        installationId: 42,
        login: "acme",
        type: "Organization",
        avatarUrl: null,
      },
    },
    db as unknown as Db,
  );
}

describe("upsertGitHubInstallation", () => {
  it("records a new installation", async () => {
    const db = fakeDb([]);

    await expect(connect(db)).resolves.toBe("connected");
    expect(db.gitHubInstallation.create).toHaveBeenCalledWith({
      data: {
        organizationId: "org_1",
        installationId: 42,
        installedById: "member_1",
        accountLogin: "acme",
        accountType: "Organization",
        accountAvatarUrl: null,
      },
    });
  });

  it("refreshes the account of the one already recorded", async () => {
    const db = fakeDb([
      { id: "row_1", installationId: 42, organizationId: "org_1" },
    ]);

    await expect(connect(db)).resolves.toBe("connected");
    expect(db.gitHubInstallation.update).toHaveBeenCalledWith({
      where: { id: "row_1" },
      data: {
        accountLogin: "acme",
        accountType: "Organization",
        accountAvatarUrl: null,
      },
    });
    expect(db.gitHubInstallation.create).not.toHaveBeenCalled();
  });

  it.each([
    ["taken", { id: "row_1", installationId: 42, organizationId: "org_2" }],
    [
      "other-account",
      { id: "row_1", installationId: 7, organizationId: "org_1" },
    ],
  ])("answers %s without writing", async (outcome, row) => {
    const db = fakeDb([row]);

    await expect(connect(db)).resolves.toBe(outcome);
    expect(db.gitHubInstallation.create).not.toHaveBeenCalled();
    expect(db.gitHubInstallation.update).not.toHaveBeenCalled();
  });
});
