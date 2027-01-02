import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { listArchivedFeedback } from "./list-archived-feedback";

type FakeDb = NonNullable<Parameters<typeof listArchivedFeedback>[1]>;
type Input = Parameters<typeof listArchivedFeedback>[0];

const input: Input = {
  projectId: "project_1",
  userId: "user_1",
  page: 2,
  pageSize: 20,
  sortBy: "updatedAt",
  sortOrder: "desc",
};

function fakeDb({
  project = { organizationId: "org_1", ticketPrefix: "ACM" } as object | null,
  membership = { id: "member_1" } as object | null,
} = {}) {
  const findMany = vi.fn().mockResolvedValue([]);
  const count = vi.fn().mockResolvedValue(41);
  const db = {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    feedback: { findMany, count },
  } as unknown as FakeDb;
  return { db, findMany, count };
}

describe("listArchivedFeedback", () => {
  it("reports an unknown Project as not found", async () => {
    const { db } = fakeDb({ project: null });
    await expect(listArchivedFeedback(input, db)).rejects.toThrow(
      NotFoundError,
    );
  });

  it("reads nothing for someone outside the Project's Organization", async () => {
    const { db, findMany } = fakeDb({ membership: null });
    await expect(listArchivedFeedback(input, db)).rejects.toThrow(
      ForbiddenError,
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("keeps the order of rows archived together from one page to the next", async () => {
    const { db, findMany } = fakeDb();
    await expect(listArchivedFeedback(input, db)).resolves.toEqual({
      items: [],
      totalCount: 41,
      pageCount: 3,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: "desc" }, { ticketNumber: "desc" }],
        skip: 20,
        take: 20,
      }),
    );
  });

  it("searches the archived Feedback of this Project only", async () => {
    const { db, findMany, count } = fakeDb();
    await listArchivedFeedback({ ...input, search: "checkout" }, db);
    const where = {
      projectId: "project_1",
      status: "closed",
      OR: expect.arrayContaining([
        {
          comment: "",
          transcript: {
            firstSentence: { contains: "checkout", mode: "insensitive" },
          },
        },
      ]) as unknown,
    };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(count).toHaveBeenCalledWith({ where });
  });
});
