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
        ["a", 0.5],
        ["b", 0.25],
      ]),
    );

    expect(activity.get("marie")).toEqual({
      conversationCount: 2,
      lastActivityAt: day(20),
      openConversationAt: day(19),
      apiEquivalentUsd: 0.75,
    });
    expect(activity.get("adam")).toEqual({
      conversationCount: 1,
      lastActivityAt: day(18),
      openConversationAt: null,
      apiEquivalentUsd: 0,
    });
  });
});
