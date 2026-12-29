import { describe, expect, it } from "vitest";
import { summarizeReviewerActivity } from "./summarize-reviewer-activity";

const day = (date: number) => new Date(Date.UTC(2026, 11, date));

describe("summarizeReviewerActivity", () => {
  it("adds up the conversations of each Reviewer", () => {
    const activity = summarizeReviewerActivity(
      [
        {
          id: "a",
          reviewerId: "marie",
          status: "ended",
          lastActivityAt: day(20),
        },
        {
          id: "b",
          reviewerId: "marie",
          status: "active",
          lastActivityAt: day(19),
        },
        {
          id: "c",
          reviewerId: "adam",
          status: "ended",
          lastActivityAt: day(18),
        },
      ],
      new Map([
        ["a", { cost: 0.5, turns: 2, unpricedTurns: 0 }],
        ["b", { cost: 0.25, turns: 3, unpricedTurns: 1 }],
      ]),
    );

    expect(activity.get("marie")).toEqual({
      conversationCount: 2,
      lastActivityAt: day(20),
      openConversationAt: day(19),
      cost: 0.75,
      turns: 5,
      unpricedTurns: 1,
    });
    expect(activity.get("adam")).toEqual({
      conversationCount: 1,
      lastActivityAt: day(18),
      openConversationAt: null,
      cost: 0,
      turns: 0,
      unpricedTurns: 0,
    });
  });
});
