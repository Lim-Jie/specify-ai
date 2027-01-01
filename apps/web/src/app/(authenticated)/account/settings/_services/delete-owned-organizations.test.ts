import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const deleteAssets = vi.fn();
const sendEvent = vi.fn().mockResolvedValue(undefined);

vi.mock("@/server/storage/delete-assets", () => ({ deleteAssets }));
vi.mock("@/server/inngest", () => ({ inngest: { send: sendEvent } }));

const { deleteOwnedOrganizations } =
  await import("./delete-owned-organizations");

type FakeDb = NonNullable<Parameters<typeof deleteOwnedOrganizations>[1]>;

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
  const projects = new Map(
    rows.flatMap(({ id, projectIds = [] }) =>
      projectIds.map((projectId) => [
        projectId,
        { id: projectId, organizationId: id },
      ]),
    ),
  );
  const closedRequests: string[] = [];

  const db = {
    organizations,
    projects,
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
      delete: async ({ where }: { where: { id: string } }) => {
        organizations.delete(where.id);
      },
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
    project: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        projects.get(where.id) ?? null,
      delete: async ({ where }: { where: { id: string } }) => {
        projects.delete(where.id);
      },
    },
    member: { findFirst: async () => ({ id: "member_1" }) },
    feedback: {
      findMany: async ({ where }: { where: { projectId: string } }) => [
        {
          screenshotId: `screenshot_of_${where.projectId}`,
          screenshotAfterId: null,
          recordingId: null,
          audioSegments: [],
          joinedAudioId: null,
        },
      ],
    },
    video: { findMany: async () => [] },
    webhookDelivery: { updateMany: async () => ({ count: 0 }) },
    webhookEvent: {
      updateMany: async () => ({ count: 0 }),
      deleteMany: async () => ({ count: 0 }),
    },
    testimonialRequest: {
      updateMany: async ({ where }: { where: { organizationId: string } }) => {
        closedRequests.push(where.organizationId);
        return { count: 0 };
      },
    },
    $transaction: async (run: (tx: unknown) => Promise<unknown>) => run(db),
  };
  return db as unknown as FakeDb & {
    organizations: Map<string, OrganizationRow>;
    projects: Map<string, unknown>;
    closedRequests: string[];
  };
}

describe("deleteOwnedOrganizations", () => {
  beforeEach(() => deleteAssets.mockReset());

  it("deletes the organizations the User owns alone, with their projects and files", async () => {
    const db = fakeDb([
      {
        id: "org_1",
        name: "Alone",
        members: [OWNER],
        projectIds: ["project_1", "project_2"],
      },
      { id: "org_2", name: "Empty", members: [OWNER] },
    ]);

    await deleteOwnedOrganizations({ userId: "user_1" }, db);

    expect([...db.organizations.keys()]).toEqual([]);
    expect([...db.projects.keys()]).toEqual([]);
    expect(deleteAssets.mock.calls.flat(2)).toEqual([
      "screenshot_of_project_1",
      "screenshot_of_project_2",
    ]);
    expect(db.closedRequests).toEqual(["org_1", "org_2"]);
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
      deleteOwnedOrganizations({ userId: "user_1" }, db),
    ).rejects.toThrow(
      new PreconditionFailedError(
        'The organization "Acme" has other members and no other owner. Remove them before deleting the account.',
      ),
    );
    expect([...db.organizations.keys()]).toEqual(["org_1", "org_2"]);
    expect([...db.projects.keys()]).toEqual(["project_1"]);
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
      deleteOwnedOrganizations({ userId: "user_1" }, db),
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

      await deleteOwnedOrganizations({ userId: "user_1" }, db);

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

    await deleteOwnedOrganizations({ userId: "user_1" }, db);

    expect([...db.organizations.keys()]).toEqual(["org_1", "org_2"]);
  });
});
