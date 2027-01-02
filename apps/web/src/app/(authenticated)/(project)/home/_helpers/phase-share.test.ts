import { FeedbackPhaseEnum } from "@/app/_domains/feedback/_helpers/feedback-phase";
import { describe, expect, it } from "vitest";
import {
  describePhaseShare,
  getPhaseProgress,
  getTotalCount,
} from "./phase-share";

function countsOf(...counts: [number, number, number, number]) {
  return FeedbackPhaseEnum.options.map((phase, index) => ({
    phase,
    count: counts[index] ?? 0,
  }));
}

describe("getPhaseProgress", () => {
  it.each([
    {
      name: "is at the start while every comment is new",
      counts: countsOf(22, 0, 0, 0),
      progress: 0,
    },
    {
      name: "is at the end once every comment is resolved",
      counts: countsOf(0, 0, 0, 5),
      progress: 1,
    },
    {
      name: "is halfway with the comments half new and half resolved",
      counts: countsOf(4, 0, 0, 4),
      progress: 0.5,
    },
    {
      name: "is exactly on the phase all of them are in",
      counts: countsOf(0, 7, 0, 0),
      progress: 1 / 3,
    },
    {
      name: "moves a little for one comment of many",
      counts: countsOf(99, 0, 0, 1),
      progress: 0.01,
    },
    {
      name: "has nothing to say without comments",
      counts: countsOf(0, 0, 0, 0),
      progress: null,
    },
  ])("$name", ({ counts, progress }) => {
    expect(getPhaseProgress(counts)).toBe(progress);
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
