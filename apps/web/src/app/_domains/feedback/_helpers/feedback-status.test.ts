import { describe, expect, it } from "vitest";
import {
  DecisionStatusEnum,
  FeedbackStatusEnum,
  OPEN_FEEDBACK_STATUSES,
  VisibleFeedbackStatusEnum,
} from "./feedback-status";

describe("Feedback Statuses", () => {
  it("lists the decisions between New and In progress", () => {
    expect(FeedbackStatusEnum.options).toEqual([
      "new",
      ...DecisionStatusEnum.options,
      "in_progress",
      "resolved",
      "closed",
    ]);
  });

  it("counts an approval as open work, and a rejection as final", () => {
    expect(OPEN_FEEDBACK_STATUSES).toEqual([
      "new",
      "approved",
      "partially_approved",
      "in_progress",
    ]);
  });

  it("shows every Status but Archived", () => {
    expect(VisibleFeedbackStatusEnum.options).toEqual(
      FeedbackStatusEnum.options.filter((status) => status !== "closed"),
    );
  });
});
