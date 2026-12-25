import { describe, expect, it } from "vitest";
import { planStatusEmail, type PendingStatusChange } from "./plan-status-email";

function change(
  feedbackId: string,
  previousStatus: string,
  newStatus: string,
  minute: number,
  actorEmail: string | null = "team@agency.test",
): PendingStatusChange {
  return {
    feedbackId,
    previousStatus,
    newStatus,
    createdAt: new Date(Date.UTC(2026, 11, 25, 10, minute)),
    actorEmail,
  };
}

function plan(changes: PendingStatusChange[], current: Record<string, string>) {
  return planStatusEmail({
    changes,
    currentStatuses: new Map(Object.entries(current)),
    recipientEmail: "Client@Example.test",
  });
}

describe("planStatusEmail", () => {
  it("tells each item's latest Status once, whatever the order the changes come in", () => {
    expect(
      plan(
        [
          change("a", "approved", "in_progress", 3),
          change("a", "new", "approved", 1),
          change("b", "in_progress", "resolved", 2),
        ],
        { a: "in_progress", b: "resolved" },
      ),
    ).toEqual([
      { feedbackId: "a", status: "in_progress" },
      { feedbackId: "b", status: "resolved" },
    ]);
  });

  it("skips an item back where it started", () => {
    expect(
      plan(
        [change("a", "new", "approved", 1), change("a", "approved", "new", 2)],
        { a: "new" },
      ),
    ).toEqual([]);
  });

  it("skips a change the recipient made, matched on the address", () => {
    expect(
      plan([change("a", "new", "approved", 1, "client@example.test ")], {
        a: "approved",
      }),
    ).toEqual([]);
  });

  it("tells a move out of Archived that is not a Restore", () => {
    expect(
      plan(
        [change("a", "new", "closed", 1), change("a", "closed", "resolved", 2)],
        { a: "resolved" },
      ),
    ).toEqual([{ feedbackId: "a", status: "resolved" }]);
  });

  it("sends nothing for Archived or Restored", () => {
    expect(
      plan(
        [change("a", "resolved", "closed", 1), change("b", "closed", "new", 1)],
        { a: "closed", b: "new" },
      ),
    ).toEqual([]);
  });

  it("skips an item that moved on since, or is Archived now", () => {
    expect(
      plan(
        [change("a", "new", "approved", 1), change("b", "new", "rejected", 1)],
        { a: "in_progress", b: "closed" },
      ),
    ).toEqual([]);
  });
});
