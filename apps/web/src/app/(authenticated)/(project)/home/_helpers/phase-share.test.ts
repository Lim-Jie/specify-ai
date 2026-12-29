import { FeedbackPhaseEnum } from "@/app/_domains/feedback/_helpers/feedback-phase";
import { describe, expect, it } from "vitest";
import {
  describePhaseShare,
  getPhaseSteps,
  getTotalCount,
} from "./phase-share";

function countsOf(...counts: [number, number, number, number]) {
  return FeedbackPhaseEnum.options.map((phase, index) => ({
    phase,
    count: counts[index] ?? 0,
  }));
}

describe("getPhaseSteps", () => {
  it.each([
    {
      name: "gives every step the colour of the only phase in use",
      counts: countsOf(22, 0, 0, 0),
      fills: ["new", "new", "new", "new"],
    },
    {
      name: "does so when that phase is the last one",
      counts: countsOf(0, 0, 0, 5),
      fills: ["resolved", "resolved", "resolved", "resolved"],
    },
    {
      name: "fills half the track with half the comments",
      counts: countsOf(50, 10, 20, 20),
      fills: ["new", "new", "in_progress", "resolved"],
    },
    {
      name: "gives each step its own phase when all are alike",
      counts: countsOf(3, 3, 3, 3),
      fills: ["new", "acceptance", "in_progress", "resolved"],
    },
    {
      name: "starts the next phase on a step at exactly a third",
      counts: countsOf(1, 1, 1, 0),
      fills: ["new", "acceptance", "in_progress", "in_progress"],
    },
    {
      name: "skips a phase without comments",
      counts: countsOf(0, 1, 0, 1),
      fills: ["acceptance", "acceptance", "resolved", "resolved"],
    },
    {
      name: "keeps a small share visible at both ends",
      counts: countsOf(1, 0, 998, 1),
      fills: ["new", "in_progress", "in_progress", "resolved"],
    },
    {
      name: "has no colour to give without comments",
      counts: countsOf(0, 0, 0, 0),
      fills: [null, null, null, null],
    },
  ])("$name", ({ counts, fills }) => {
    expect(getPhaseSteps(counts)).toEqual(
      counts.map((phaseCount, index) => ({
        ...phaseCount,
        fillPhase: fills[index],
      })),
    );
  });
});

describe("getTotalCount", () => {
  it("adds the phases up", () => {
    expect(getTotalCount(countsOf(1, 6, 2, 2))).toBe(11);
  });
});

describe("describePhaseShare", () => {
  it.each([
    { count: 50, total: 100, text: "50 comments, 50% of all comments" },
    { count: 1, total: 3, text: "1 comment, 33% of all comments" },
    { count: 0, total: 3, text: "0 comments, 0% of all comments" },
    { count: 3, total: 3, text: "3 comments, 100% of all comments" },
    { count: 1, total: 1200, text: "1 comment, 1% of all comments" },
    { count: 1199, total: 1200, text: "1,199 comments, 99% of all comments" },
    { count: 0, total: 0, text: "0 comments" },
  ])("reads $count of $total as $text", ({ count, total, text }) => {
    expect(describePhaseShare(count, total, "all comments")).toBe(text);
  });
});
