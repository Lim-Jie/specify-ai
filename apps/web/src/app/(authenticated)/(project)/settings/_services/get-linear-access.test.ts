import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getLinearAccess } = await import("./get-linear-access");

type FakeDb = NonNullable<Parameters<typeof getLinearAccess>[1]>;

function fakeDb(
  member: { organizationId: string } | null,
  installation: { id: string } | null = null,
) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    linearInstallation: {
      findUnique: vi.fn().mockResolvedValue(installation),
    },
  } as unknown as FakeDb;
}

const input = { userId: "user_1", headers: new Headers() };

beforeEach(() => getFullOrganization.mockResolvedValue({ id: "org_1" }));

describe("getLinearAccess", () => {
  it("refuses a caller who is not an owner or an admin", async () => {
    await expect(getLinearAccess(input, fakeDb(null))).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
  });

  it("refuses a caller with no active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    await expect(getLinearAccess(input, fakeDb(null))).rejects.toThrow(
      new BadRequestError("No active organization."),
    );
  });

  it("reports an organization with no installation as a bad request", async () => {
    await expect(
      getLinearAccess(input, fakeDb({ organizationId: "org_1" })),
    ).rejects.toThrow(new BadRequestError("Linear is not connected."));
  });

  // A caller may administrate several: only the one on the screen counts.
  it("only accepts an owner or admin of the active organization", async () => {
    const db = fakeDb(
      { organizationId: "org_1" },
      { id: "linear_installation_1" },
    );

    await expect(getLinearAccess(input, db)).resolves.toEqual({
      organizationId: "org_1",
    });

    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: {
        organizationId: "org_1",
        userId: "user_1",
        role: { in: ["owner", "admin"] },
      },
      select: { organizationId: true },
    });
  });
});
