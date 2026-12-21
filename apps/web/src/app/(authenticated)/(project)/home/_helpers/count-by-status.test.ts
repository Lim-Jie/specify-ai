import { describe, expect, it } from "vitest";
import { countByStatus } from "./count-by-status";

describe("countByStatus", () => {
  it("counts each column in the order of the Task board, without the archived", () => {
    const feedback = ["resolved", "new", "closed", "new"].map((status) => ({
      status,
    }));

    expect(countByStatus(feedback)).toEqual([
      { status: "new", count: 2 },
      { status: "in_progress", count: 0 },
      { status: "resolved", count: 1 },
    ]);
  });
});
