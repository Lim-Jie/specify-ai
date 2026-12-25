import { describe, expect, it } from "vitest";
import { countByStatus } from "./count-by-status";
import {
  FeedbackStatusEnum,
  VisibleFeedbackStatusEnum,
} from "./feedback-status";

const feedback = [
  "resolved",
  "new",
  "closed",
  "new",
  "rejected",
  "approved",
  "partially_approved",
].map((status) => ({ status }));

describe("countByStatus", () => {
  it("counts every Feedback once across all Statuses, whatever its Status", () => {
    const counts = countByStatus(feedback, FeedbackStatusEnum.options);

    expect(counts).toEqual([
      { status: "new", count: 2 },
      { status: "approved", count: 1 },
      { status: "partially_approved", count: 1 },
      { status: "rejected", count: 1 },
      { status: "in_progress", count: 0 },
      { status: "resolved", count: 1 },
      { status: "closed", count: 1 },
    ]);
    expect(counts.reduce((sum, { count }) => sum + count, 0)).toBe(
      feedback.length,
    );
  });

  it("leaves the Archived out of the visible Statuses", () => {
    expect(
      countByStatus(feedback, VisibleFeedbackStatusEnum.options).map(
        ({ status }) => status,
      ),
    ).not.toContain("closed");
  });
});
