import { describe, expect, it } from "vitest";
import { matchesFeedbackSearch } from "./matches-feedback-search";

const item = { ticketId: "ACM-12", comment: "The Subscribe button is grey" };

describe("matchesFeedbackSearch", () => {
  it.each(["", "  ", "ACM-12", "acm-12", "12", "#12", "subscribe"])(
    "matches %j",
    (search) => {
      expect(matchesFeedbackSearch(item, search)).toBe(true);
    },
  );

  it.each(["ACM-1", "BOB-12", "2", "112", "red"])(
    "does not match %j",
    (search) => {
      expect(matchesFeedbackSearch(item, search)).toBe(false);
    },
  );

  it("finds a number written in the comment too", () => {
    expect(
      matchesFeedbackSearch(
        { ticketId: "ACM-3", comment: "Step 12 fails" },
        "12",
      ),
    ).toBe(true);
  });
});
