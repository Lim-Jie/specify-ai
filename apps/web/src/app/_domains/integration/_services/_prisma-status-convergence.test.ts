import type { prisma } from "@workspace/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaStatusConvergence } from "./_prisma-status-convergence";

vi.mock("@/server/inngest", () => ({ inngest: { send: vi.fn() } }));

/** A transaction client over one Feedback per id, each in its own Status. */
function fakeDb(statuses: Record<string, string>) {
  const tx = {
    feedback: {
      findMany: vi.fn(async () =>
        Object.entries(statuses).map(([id, status]) => ({ id, status })),
      ),
      updateManyAndReturn: vi.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id })),
      ),
    },
    feedbackStatusChange: {
      createManyAndReturn: vi.fn(
        async ({ data }: { data: Array<{ feedbackId: string }> }) =>
          data.map(({ feedbackId }) => ({
            id: `row_${feedbackId}`,
            feedbackId,
          })),
      ),
    },
  };
  const db = {
    $transaction: vi.fn(async (run: (client: typeof tx) => unknown) => run(tx)),
  };
  return { tx, db: db as unknown as typeof prisma };
}

describe("prismaStatusConvergence.writeStatuses", () => {
  beforeEach(() => vi.clearAllMocks());

  it("writes a Status change row for each real change in the same transaction", async () => {
    const { tx, db } = fakeDb({ a: "new", b: "resolved" });

    const written = await prismaStatusConvergence(db).store.writeStatuses({
      feedbackIds: ["a", "b"],
      status: "resolved",
      changedBy: { actorKind: "user", actorUserId: "user_1" },
    });

    expect(tx.feedbackStatusChange.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        {
          feedbackId: "a",
          previousStatus: "new",
          newStatus: "resolved",
          actorKind: "user",
          origin: null,
          actorUserId: "user_1",
        },
      ],
      select: { id: true, feedbackId: true },
    });
    expect(written).toEqual([
      { id: "a", previousStatus: "new", statusChangeId: "row_a" },
      { id: "b", previousStatus: "resolved" },
    ]);
  });

  it("writes no row when no Status really changed", async () => {
    const { tx, db } = fakeDb({ a: "resolved" });

    await prismaStatusConvergence(db).store.writeStatuses({
      feedbackIds: ["a"],
      status: "resolved",
      changedBy: { actorKind: "user", actorUserId: "user_1" },
    });

    expect(tx.feedbackStatusChange.createManyAndReturn).not.toHaveBeenCalled();
  });

  it("names the Tracker of a Tracker's change", async () => {
    const { tx, db } = fakeDb({ a: "in_progress" });

    await prismaStatusConvergence(db).store.writeStatuses({
      feedbackIds: ["a"],
      status: "resolved",
      changedBy: { actorKind: "tracker", origin: "jira" },
    });

    expect(tx.feedbackStatusChange.createManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            actorKind: "tracker",
            origin: "jira",
            actorUserId: null,
          }),
        ],
      }),
    );
  });
});
