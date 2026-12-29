import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { listTickets } from "./list-tickets";
import type { ListTicketsInput } from "./list-tickets.schema";

type FakeDb = NonNullable<Parameters<typeof listTickets>[1]>;

const project = { organizationId: "org_1", ticketPrefix: "ACM" };

const input: ListTicketsInput & { userId: string } = {
  projectId: "project_1",
  userId: "user_1",
  page: 1,
  search: "",
  statuses: [],
  reporters: [],
  types: [],
  assignees: [],
  sort: "created",
  order: "desc",
};

const row = {
  id: "feedback_1",
  ticketNumber: 12,
  createdAt: new Date("2026-11-01T00:00:00Z"),
  updatedAt: new Date("2026-11-02T00:00:00Z"),
  status: "new",
  requestType: "backend",
  comment: "Fix this",
  recordingDurationMs: null,
  transcript: null,
  reviewer: { name: "Ada", colorSlot: 1 },
  assignee: { id: "member_1", user: { name: "Grace", image: null } },
};

function fakeDb({
  loadedProject = project,
  membership = { id: "member_1" },
  counts = [{ status: "new", _count: { _all: 1 } }],
  rows = [row],
}: {
  loadedProject?: typeof project | null;
  membership?: { id: string } | null;
  counts?: { status: string; _count: { _all: number } }[];
  rows?: unknown[];
} = {}) {
  const findMany = vi.fn().mockResolvedValue(rows);
  const groupBy = vi.fn().mockResolvedValue(counts);
  const db = {
    project: { findUnique: vi.fn().mockResolvedValue(loadedProject) },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    feedback: { findMany, groupBy },
  } as unknown as FakeDb;
  return { db, findMany, groupBy };
}

/** What narrows the list, beside its Project. */
async function readFilters(overrides: Partial<ListTicketsInput>) {
  const { db, groupBy } = fakeDb();
  await listTickets({ ...input, ...overrides }, db);
  const [query] = groupBy.mock.calls[0] as [
    { where: { projectId: string; AND: unknown[] } },
  ];
  expect(query.where.projectId).toBe("project_1");
  return query.where.AND;
}

describe("listTickets", () => {
  it("reports an unknown project as not found", async () => {
    const { db } = fakeDb({ loadedProject: null });
    await expect(listTickets(input, db)).rejects.toThrow(
      new NotFoundError("Project not found."),
    );
  });

  it("reads nothing for a caller outside the project's organization", async () => {
    const { db, findMany, groupBy } = fakeDb({ membership: null });
    await expect(listTickets(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(groupBy).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it("answers a row with its ticket ID, type, reporter and assignee", async () => {
    const { tickets, totalCount } = await listTickets(input, fakeDb().db);
    expect(totalCount).toBe(1);
    expect(tickets).toEqual([
      {
        id: "feedback_1",
        ticketId: "ACM-12",
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        status: "new",
        requestType: "backend",
        comment: "Fix this",
        titleSource: "note",
        reviewer: { name: "Ada", colorSlot: 1 },
        assignee: { id: "member_1", name: "Grace", image: null },
      },
    ]);
  });

  it("leaves archived tickets out until they are asked for", async () => {
    expect(await readFilters({})).toContainEqual({
      status: { not: "closed" },
    });
    expect(await readFilters({ statuses: ["new", "closed"] })).toContainEqual({
      status: { in: ["new", "closed"] },
    });
  });

  it("finds a ticket by its ID in this project, and by its text", async () => {
    const byText = { comment: { contains: "acm-12", mode: "insensitive" } };
    expect(await readFilters({ search: " acm-12 " })).toContainEqual({
      OR: [
        byText,
        expect.objectContaining({ comment: "" }),
        { ticketNumber: 12 },
      ],
    });
    // The number of another project's ticket is not one of this project's.
    expect(await readFilters({ search: "XYZ-12" })).toContainEqual({
      OR: [
        { comment: { contains: "XYZ-12", mode: "insensitive" } },
        expect.objectContaining({ comment: "" }),
      ],
    });
  });

  it("searches for a percent sign and an underscore as they are", async () => {
    expect(await readFilters({ search: "50%_\\" })).toContainEqual({
      OR: [
        { comment: { contains: "50\\%\\_\\\\", mode: "insensitive" } },
        expect.objectContaining({ comment: "" }),
      ],
    });
  });

  it("filters by type and assignee, with none as a value of each", async () => {
    const filters = await readFilters({
      types: ["frontend", "unclassified"],
      assignees: ["unassigned", "member_1"],
    });
    expect(filters).toContainEqual({
      OR: [
        { requestType: { in: ["frontend", "unclassified"] } },
        { requestType: null },
      ],
    });
    expect(filters).toContainEqual({
      OR: [
        { assigneeId: { in: ["unassigned", "member_1"] } },
        { assigneeId: null },
      ],
    });
  });

  it("filters by reporter inside this project alone, beside the others", async () => {
    // `readFilters` holds the Project to its own id, so the id of a Reviewer of
    // another one, or of nobody, finds nothing.
    const filters = await readFilters({
      reporters: ["reviewer_1", "made-up"],
      assignees: ["member_1"],
    });
    expect(filters).toContainEqual({
      reviewerId: { in: ["reviewer_1", "made-up"] },
    });
    expect(filters).toContainEqual({
      OR: [{ assigneeId: { in: ["member_1"] } }],
    });
    expect(JSON.stringify(await readFilters({}))).not.toContain("reviewerId");
  });

  it("answers a page past the end with the last one", async () => {
    const { db, findMany } = fakeDb({
      counts: [
        { status: "new", _count: { _all: 60 } },
        { status: "resolved", _count: { _all: 41 } },
      ],
    });
    const result = await listTickets({ ...input, page: 9 }, db);
    expect(result).toMatchObject({ page: 3, pageCount: 3, totalCount: 101 });
    expect(findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ skip: 100, take: 50 }),
    );
  });

  it("answers an empty project with one empty page", async () => {
    const { db } = fakeDb({ counts: [], rows: [] });
    expect(await listTickets(input, db)).toMatchObject({
      tickets: [],
      totalCount: 0,
      page: 1,
      pageCount: 1,
    });
  });

  it("orders by status from New to Archived, across a page", async () => {
    const { db, findMany } = fakeDb({
      counts: [
        { status: "in_progress", _count: { _all: 30 } },
        { status: "new", _count: { _all: 40 } },
      ],
    });
    await listTickets({ ...input, sort: "status", order: "asc" }, db);
    expect(findMany.mock.calls.map(([query]) => query as unknown)).toEqual([
      expect.objectContaining({
        skip: 0,
        take: 40,
        where: { AND: [expect.anything(), { status: "new" }] },
      }),
      expect.objectContaining({
        skip: 0,
        take: 10,
        where: { AND: [expect.anything(), { status: "in_progress" }] },
      }),
    ]);
  });
});
