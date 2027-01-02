import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const deleteAssets = vi.fn();
const deleteStorageObjects = vi.fn();
const sendEvent = vi.fn().mockResolvedValue(undefined);

vi.mock("@/server/storage/delete-assets", () => ({ deleteAssets }));
vi.mock("@/server/storage/objects", () => ({ deleteStorageObjects }));
vi.mock("@/server/inngest", () => ({ inngest: { send: sendEvent } }));

const { deleteUserWithOrganizations } =
  await import("./delete-user-with-organizations");

type FakeDb = NonNullable<Parameters<typeof deleteUserWithOrganizations>[1]>;

type OrganizationRow = {
  id: string;
  name: string;
  members: { userId: string; role: string }[];
  projectIds?: string[];
  subscription?: { stripeSubscriptionId: string | null; status: string };
};

const OWNER = { userId: "user_1", role: "owner" };
const COLLEAGUE = { userId: "user_2", role: "admin" };

/** Applies the filters of the service to rows kept in memory. */
function fakeDb(rows: OrganizationRow[]) {
  const organizations = new Map(rows.map((row) => [row.id, row]));
  const users = new Set(["user_1"]);
  const closedRequests: string[] = [];

  const db = {
    organizations,
    users,
    closedRequests,
    organization: {
      findMany: async ({
        where,
      }: {
        where: { members: { some: { userId: string } } };
      }) => {
        const { userId } = where.members.some;
        const isOwner = (row: OrganizationRow, isUser: boolean) =>
          row.members.some(
            (member) =>
              member.role === "owner" && (member.userId === userId) === isUser,
          );
        return [...organizations.values()]
          .filter((row) => isOwner(row, true) && !isOwner(row, false))
          .map((row) => ({
            id: row.id,
            name: row.name,
            _count: {
              members: row.members.filter((member) => member.userId !== userId)
                .length,
            },
            projects: (row.projectIds ?? []).map((id) => ({ id })),
          }));
      },
      deleteMany: async ({ where }: { where: { id: { in: string[] } } }) => {
        for (const id of where.id.in) organizations.delete(id);
      },
    },
    user: {
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        users.delete(where.id);
        return { id: where.id, email: "gone@example.com" };
      }),
    },
    subscription: {
      findFirst: async ({
        where,
      }: {
        where: { referenceId: { in: string[] }; status: { notIn: string[] } };
      }) => {
        const row = [...organizations.values()].find(
          ({ id, subscription }) =>
            where.referenceId.in.includes(id) &&
            subscription?.stripeSubscriptionId &&
            !where.status.notIn.includes(subscription.status),
        );
        return row ? { referenceId: row.id } : null;
      },
    },
    feedback: {
      findMany: async ({ where }: { where: { projectId: { in: string[] } } }) =>
        where.projectId.in.map((projectId) => ({
          screenshotId: `screenshot_of_${projectId}`,
          screenshotAfterId: null,
          recordingId: null,
          audioSegments: [],
          joinedAudioId: null,
        })),
    },
    video: { findMany: async () => [] },
    testimonial: { findMany: async () => [{ photoKey: "photo_1.png" }] },
    testimonialRequest: {
      updateMany: async ({ where }: { where: { organizationId: string } }) => {
        closedRequests.push(where.organizationId);
        return { count: 0 };
      },
    },
    // Puts the rows back when the work inside fails, as the database does.
    $transaction: async (run: (tx: unknown) => Promise<unknown>) => {
      const before = new Map(organizations);
      try {
        return await run(db);
      } catch (error) {
        for (const [id, row] of before) organizations.set(id, row);
        throw error;
      }
    },
  };
  return db as unknown as FakeDb & {
    organizations: Map<string, OrganizationRow>;
    users: Set<string>;
    user: { delete: Mock };
    closedRequests: string[];
  };
}

describe("deleteUserWithOrganizations", () => {
  beforeEach(() => {
    deleteAssets.mockReset().mockResolvedValue(undefined);
    deleteStorageObjects.mockReset().mockResolvedValue({ errors: [] });
  });

  it("deletes the User, and the organizations they own alone with their files", async () => {
    const db = fakeDb([
      {
        id: "org_1",
        name: "Alone",
        members: [OWNER],
        projectIds: ["project_1", "project_2"],
      },
      { id: "org_2", name: "Empty", members: [OWNER] },
    ]);

    await expect(
      deleteUserWithOrganizations({ userId: "user_1" }, db),
    ).resolves.toEqual({ id: "user_1", email: "gone@example.com" });

    expect([...db.organizations.keys()]).toEqual([]);
    expect([...db.users]).toEqual([]);
    expect(deleteAssets).toHaveBeenCalledWith([
      "screenshot_of_project_1",
      "screenshot_of_project_2",
    ]);
    expect(deleteStorageObjects).toHaveBeenCalledWith(["photo_1.png"]);
    expect(db.closedRequests).toEqual(["org_1", "org_2"]);
  });

  it("keeps the organizations and every file when the User cannot be deleted", async () => {
    const db = fakeDb([
      {
        id: "org_1",
        name: "Alone",
        members: [OWNER],
        projectIds: ["project_1"],
      },
    ]);
    const outage = new Error("the database is unreachable");
    db.user.delete.mockRejectedValue(outage);

    await expect(
      deleteUserWithOrganizations({ userId: "user_1" }, db),
    ).rejects.toBe(outage);

    expect([...db.organizations.keys()]).toEqual(["org_1"]);
    expect(deleteAssets).not.toHaveBeenCalled();
    expect(deleteStorageObjects).not.toHaveBeenCalled();
  });

  it("reports the deletion as done when a file cannot be removed", async () => {
    deleteAssets.mockRejectedValue(new Error("the database is unreachable"));
    const log = vi.spyOn(console, "error").mockReturnValue(undefined);

    await expect(
      deleteUserWithOrganizations(
        { userId: "user_1" },
        fakeDb([{ id: "org_1", name: "Alone", members: [OWNER] }]),
      ),
    ).resolves.toMatchObject({ id: "user_1" });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("refuses while one of them has other members, and names it", async () => {
    const db = fakeDb([
      {
        id: "org_1",
        name: "Alone",
        members: [OWNER],
        projectIds: ["project_1"],
      },
      { id: "org_2", name: "Acme", members: [OWNER, COLLEAGUE] },
    ]);

    await expect(
      deleteUserWithOrganizations({ userId: "user_1" }, db),
    ).rejects.toThrow(
      new PreconditionFailedError(
        'The organization "Acme" has other members and no other owner. Remove them before deleting the account.',
      ),
    );
    expect([...db.organizations.keys()]).toEqual(["org_1", "org_2"]);
    expect([...db.users]).toEqual(["user_1"]);
  });

  it("refuses while one of them has a running subscription, and names it", async () => {
    const db = fakeDb([
      {
        id: "org_1",
        name: "Acme",
        members: [OWNER],
        subscription: { stripeSubscriptionId: "sub_1", status: "past_due" },
      },
    ]);

    await expect(
      deleteUserWithOrganizations({ userId: "user_1" }, db),
    ).rejects.toThrow(
      'The organization "Acme" has a subscription that has not ended.',
    );
    expect([...db.organizations.keys()]).toEqual(["org_1"]);
  });

  it.each([
    { stripeSubscriptionId: "sub_1", status: "canceled" },
    // Given by an admin, so nothing is charged.
    { stripeSubscriptionId: null, status: "active" },
  ])(
    "deletes one whose subscription costs nothing: %j",
    async (subscription) => {
      const db = fakeDb([
        { id: "org_1", name: "Acme", members: [OWNER], subscription },
      ]);

      await deleteUserWithOrganizations({ userId: "user_1" }, db);

      expect([...db.organizations.keys()]).toEqual([]);
    },
  );

  it("leaves the organizations that keep an owner", async () => {
    const db = fakeDb([
      {
        id: "org_1",
        name: "Two owners",
        members: [OWNER, { userId: "user_2", role: "owner" }],
      },
      {
        id: "org_2",
        name: "Joined",
        members: [
          { userId: "user_1", role: "admin" },
          { userId: "user_2", role: "owner" },
        ],
      },
    ]);

    await deleteUserWithOrganizations({ userId: "user_1" }, db);

    expect([...db.organizations.keys()]).toEqual(["org_1", "org_2"]);
  });
});
