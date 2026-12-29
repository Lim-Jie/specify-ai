import type { FeedbackTimelineEntry } from "@/app/_domains/feedback/_services/list-feedback-timeline";
import type { FeedbackStatus } from "@/app/_domains/feedback";
import { describe, expect, it } from "vitest";
import { buildStatusHistory } from "./build-status-history";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 9, minute));

const created: FeedbackTimelineEntry = {
  kind: "created",
  id: "created-1",
  createdAt: at(0),
  actor: { kind: "reviewer", name: "Ann" },
};

const change = (
  minute: number,
  previousStatus: FeedbackStatus,
  newStatus: FeedbackStatus,
): FeedbackTimelineEntry => ({
  kind: "status",
  id: `change-${minute}`,
  createdAt: at(minute),
  previousStatus,
  newStatus,
  actor: { kind: "agent" },
});

describe("buildStatusHistory", () => {
  it("starts at New, when the Feedback was created", () => {
    expect(buildStatusHistory([created], "new")).toEqual([
      { status: "new", enteredAt: at(0) },
    ]);
  });

  it("lists each change in order, a Status that comes back included", () => {
    const history = buildStatusHistory(
      [
        created,
        change(5, "new", "in_progress"),
        {
          kind: "edited",
          id: "edit-1",
          createdAt: at(6),
          actor: { kind: "member", name: "Dana" },
        },
        change(7, "in_progress", "new"),
        change(9, "new", "in_progress"),
      ],
      "in_progress",
    );

    expect(history).toEqual([
      { status: "new", enteredAt: at(0) },
      { status: "in_progress", enteredAt: at(5) },
      { status: "new", enteredAt: at(7) },
      { status: "in_progress", enteredAt: at(9) },
    ]);
  });

  it("lists the current Status without a time when no change was recorded", () => {
    expect(buildStatusHistory([created], "resolved")).toEqual([
      { status: "new", enteredAt: at(0) },
      { status: "resolved", enteredAt: null },
    ]);
  });

  it("lists a Status left before the record began without a time", () => {
    expect(
      buildStatusHistory(
        [created, change(30, "approved", "in_progress")],
        "in_progress",
      ),
    ).toEqual([
      { status: "new", enteredAt: at(0) },
      { status: "approved", enteredAt: null },
      { status: "in_progress", enteredAt: at(30) },
    ]);
  });
});
