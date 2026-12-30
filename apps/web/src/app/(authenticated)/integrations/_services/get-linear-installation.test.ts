import { ForbiddenError } from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getLinearInstallation } = await import("./get-linear-installation");

type Db = NonNullable<Parameters<typeof getLinearInstallation>[1]>;

function getInstallation(
  linkHealthIssues: (string | null)[],
  member: object | null = {},
) {
  return getLinearInstallation({ headers: new Headers(), userId: "user_1" }, {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    linearInstallation: {
      findUnique: vi.fn().mockResolvedValue({
        id: "installation_1",
        linearOrgId: "linear_org_acme",
        linearOrgName: "Acme",
        linearOrgUrlKey: "acme",
        healthState: "connected",
        connectedWith: "api_key",
        keyOwnerName: "Priya Raman",
        accessToken: "encrypted-key",
        refreshToken: null,
        installedBy: { user: { name: "Sam" } },
        projectLinks: linkHealthIssues.map((linkHealthIssue) => ({
          linkHealthIssue,
        })),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      }),
    },
  } as unknown as Db);
}

beforeEach(() => getFullOrganization.mockResolvedValue({ id: "org_1" }));

describe("getLinearInstallation", () => {
  it("says how Linear is connected, and never sends the key", async () => {
    const installation = await getInstallation([null, "stale_label"]);

    expect(installation).toMatchObject({
      linearOrgName: "Acme",
      connectedWithApiKey: true,
      keyOwnerName: "Priya Raman",
      linkedProjects: 2,
      lacksPermission: false,
    });
    expect(JSON.stringify(installation)).not.toContain("encrypted-key");
  });

  it("says when Linear refused a write for a missing permission", async () => {
    await expect(
      getInstallation([null, "missing_permission"]),
    ).resolves.toMatchObject({ lacksPermission: true });
  });

  it("refuses somebody who is not in the active organization", async () => {
    await expect(getInstallation([], null)).rejects.toThrow(ForbiddenError);
  });
});
