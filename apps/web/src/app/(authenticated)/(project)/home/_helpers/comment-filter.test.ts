import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { describe, expect, it } from "vitest";
import {
  COMMENT_FILTERS,
  getEmptyFilterMessage,
  getFilterStatuses,
  getPhasePressedState,
} from "./comment-filter";

describe("COMMENT_FILTERS", () => {
  it("keeps every Status an address could already hold, and adds Acceptance", () => {
    expect([...COMMENT_FILTERS].sort()).toEqual(
      [
        "acceptance",
        ...FeedbackStatusEnum.options.filter((status) => status !== "closed"),
      ].sort(),
    );
  });
});

describe("getFilterStatuses", () => {
  it("lets the three decisions through for Acceptance", () => {
    expect(getFilterStatuses("acceptance")).toEqual([
      "approved",
      "partially_approved",
      "rejected",
    ]);
  });

  it("lets one Status through for its own name", () => {
    expect(getFilterStatuses("new")).toEqual(["new"]);
    expect(getFilterStatuses("approved")).toEqual(["approved"]);
  });
});

describe("getPhasePressedState", () => {
  it("is on for the phase itself", () => {
    expect(getPhasePressedState("acceptance", "acceptance")).toBe(true);
    expect(getPhasePressedState("resolved", "resolved")).toBe(true);
  });

  it("is mixed for a Status inside the phase", () => {
    expect(getPhasePressedState("approved", "acceptance")).toBe("mixed");
  });

  it("is off for another phase and without a filter", () => {
    expect(getPhasePressedState("approved", "new")).toBe(false);
    expect(getPhasePressedState("acceptance", "new")).toBe(false);
    expect(getPhasePressedState(null, "new")).toBe(false);
  });
});

describe("getEmptyFilterMessage", () => {
  it("names what the filter is", () => {
    expect(getEmptyFilterMessage("acceptance")).toBe(
      "No comments in this phase.",
    );
    expect(getEmptyFilterMessage("rejected")).toBe(
      "No comments with this status.",
    );
  });
});
