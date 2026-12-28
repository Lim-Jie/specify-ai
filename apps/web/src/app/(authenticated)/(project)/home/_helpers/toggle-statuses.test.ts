import type { VisibleFeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";
import { describe, expect, it } from "vitest";
import { toggleStatuses } from "./toggle-statuses";

const decisions: VisibleFeedbackStatus[] = [
  "approved",
  "partially_approved",
  "rejected",
];

describe("toggleStatuses", () => {
  it("unticks a status and ticks it again", () => {
    const unticked = toggleStatuses(new Set(), ["new"]);
    expect([...unticked]).toEqual(["new"]);
    expect([...toggleStatuses(unticked, ["new"])]).toEqual([]);
  });

  it("unticks the whole group when all of it is ticked", () => {
    expect([...toggleStatuses(new Set(["new"]), decisions)]).toEqual([
      "new",
      ...decisions,
    ]);
  });

  it("ticks the whole group when only some of it is ticked", () => {
    expect([
      ...toggleStatuses(new Set(["new", "rejected"]), decisions),
    ]).toEqual(["new"]);
  });

  it("leaves the set it was given alone", () => {
    const unticked = new Set<VisibleFeedbackStatus>(["new"]);
    toggleStatuses(unticked, decisions);
    expect([...unticked]).toEqual(["new"]);
  });
});
