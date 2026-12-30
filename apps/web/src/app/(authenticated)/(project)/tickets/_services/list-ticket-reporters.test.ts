import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { listTicketReporters } from "./list-ticket-reporters";

type FakeDb = NonNullable<Parameters<typeof listTicketReporters>[1]>;

const input = { projectId: "project_1", userId: "user_1" };

function reviewer(
  id: string,
  name: string,
  {
    email = null,
    ticketNumber = 1,
  }: { email?: string | null; ticketNumber?: number } = {},
) {
  return { id, name, email, colorSlot: 1, ticketNumber };
}

function fakeDb({
  project = { organizationId: "org_1", ticketPrefix: "ACM" },
  membership = { id: "member_1" },
  reviewers = [],
}: {
  project?: { organizationId: string; ticketPrefix: string } | null;
  membership?: { id: string } | null;
  reviewers?: ReturnType<typeof reviewer>[];
} = {}) {
  const findMany = vi
    .fn()
    .mockResolvedValue(
      reviewers.map(({ ticketNumber: _ticketNumber, ...row }) => row),
    );
  const groupBy = vi.fn().mockResolvedValue(
    reviewers.map(({ id, ticketNumber }) => ({
      reviewerId: id,
      _min: { ticketNumber },
    })),
  );
  const findMember = vi.fn().mockResolvedValue(membership);
  const db = {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: findMember },
    reviewer: { findMany },
    feedback: { groupBy },
  } as unknown as FakeDb;
  return { db, findMany, groupBy, findMember };
}

describe("listTicketReporters", () => {
  it("reports an unknown project as not found", async () => {
    const { db, findMany } = fakeDb({ project: null });
    await expect(listTicketReporters(input, db)).rejects.toThrow(
      new NotFoundError("Project not found."),
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("reads nobody for a caller outside the project's organization", async () => {
    const { db, findMany, groupBy, findMember } = fakeDb({ membership: null });
    await expect(listTicketReporters(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(findMember).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: "org_1", userId: "user_1" },
      }),
    );
    expect(findMany).not.toHaveBeenCalled();
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("asks for those of this project who reported a ticket", async () => {
    const { db, findMany, groupBy } = fakeDb();
    expect(await listTicketReporters(input, db)).toEqual([]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: "project_1", feedback: { some: {} } },
      }),
    );
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { projectId: "project_1" } }),
    );
  });

  it("lists them by name, whatever its case, without their email", async () => {
    const { db } = fakeDb({
      reviewers: [
        reviewer("reviewer_1", "Zoe", { email: "zoe@example.com" }),
        reviewer("reviewer_2", "ada"),
        reviewer("reviewer_3", "Grace"),
      ],
    });
    expect(await listTicketReporters(input, db)).toEqual([
      { id: "reviewer_2", name: "ada", colorSlot: 1, namesake: null },
      { id: "reviewer_3", name: "Grace", colorSlot: 1, namesake: null },
      { id: "reviewer_1", name: "Zoe", colorSlot: 1, namesake: null },
    ]);
  });

  it("tells those of one name apart", async () => {
    const { db } = fakeDb({
      reviewers: [
        reviewer("reviewer_1", "Ada", { ticketNumber: 3 }),
        reviewer("reviewer_2", "Grace", { ticketNumber: 5 }),
        reviewer("reviewer_3", "Ada", {
          ticketNumber: 12,
          email: "ada@example.com",
        }),
      ],
    });
    expect(
      (await listTicketReporters(input, db)).map(({ id, namesake }) => ({
        id,
        namesake,
      })),
    ).toEqual([
      {
        id: "reviewer_1",
        namesake: { email: null, firstTicketId: "ACM-3" },
      },
      {
        id: "reviewer_3",
        namesake: { email: "ada@example.com", firstTicketId: "ACM-12" },
      },
      { id: "reviewer_2", namesake: null },
    ]);
  });
});
