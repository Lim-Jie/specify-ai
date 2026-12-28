import { describe, expect, it } from "vitest";
import {
  countByPhase,
  getFeedbackPhase,
  getFeedbackPhaseLabel,
  PHASE_GROUPS,
} from "./feedback-phase";
import {
  DecisionStatusEnum,
  FeedbackStatusEnum,
  VisibleFeedbackStatusEnum,
} from "./feedback-status";

describe("PHASE_GROUPS", () => {
  it("lists the four phases in order", () => {
    expect(
      PHASE_GROUPS.map(({ phase }) => getFeedbackPhaseLabel(phase)),
    ).toEqual(["New", "Acceptance", "In progress", "Resolved"]);
  });

  it("holds every visible Status once, in the order of the enum", () => {
    expect(PHASE_GROUPS.flatMap(({ statuses }) => statuses)).toEqual(
      VisibleFeedbackStatusEnum.options,
    );
  });

  it("divides Acceptance only, into the three decisions", () => {
    expect(PHASE_GROUPS.filter(({ isDivided }) => isDivided)).toEqual([
      {
        phase: "acceptance",
        statuses: DecisionStatusEnum.options,
        isDivided: true,
      },
    ]);
  });
});

describe("getFeedbackPhase", () => {
  it.each([
    { status: "new", phase: "new" },
    { status: "approved", phase: "acceptance" },
    { status: "partially_approved", phase: "acceptance" },
    { status: "rejected", phase: "acceptance" },
    { status: "in_progress", phase: "in_progress" },
    { status: "resolved", phase: "resolved" },
    { status: "closed", phase: null },
    { status: "unheard_of", phase: null },
  ])("puts $status in $phase", ({ status, phase }) => {
    expect(getFeedbackPhase(status)).toBe(phase);
  });
});

describe("countByPhase", () => {
  it("adds the three decisions up and leaves the Archived out", () => {
    const feedback = [
      ...FeedbackStatusEnum.options,
      "new",
      "rejected",
      "closed",
    ].map((status) => ({ status }));

    expect(countByPhase(feedback)).toEqual([
      { phase: "new", count: 2 },
      { phase: "acceptance", count: 4 },
      { phase: "in_progress", count: 1 },
      { phase: "resolved", count: 1 },
    ]);
  });

  it("shows a phase nobody is in as zero", () => {
    expect(countByPhase([]).map(({ count }) => count)).toEqual([0, 0, 0, 0]);
  });
});
