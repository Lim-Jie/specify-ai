import { describe, expect, it } from "vitest";
import type { FeedbackStatus } from "@/app/_domains/feedback";
import { toTrackerStatus, type TrackerStatus } from "./tracker-status";

describe("toTrackerStatus", () => {
  const rows: Array<{ status: FeedbackStatus; shown: TrackerStatus }> = [
    { status: "new", shown: "new" },
    { status: "approved", shown: "new" },
    { status: "partially_approved", shown: "new" },
    { status: "rejected", shown: "closed" },
    { status: "in_progress", shown: "in_progress" },
    { status: "resolved", shown: "resolved" },
    { status: "closed", shown: "closed" },
  ];

  it.each(rows)("shows $status as $shown", ({ status, shown }) => {
    expect(toTrackerStatus(status)).toBe(shown);
  });
});
