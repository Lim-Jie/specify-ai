import { describe, expect, it } from "vitest";
import { matchesBoardSearch } from "./board-search";

const item = { ticketId: "ACM-12", comment: "The Subscribe button is grey" };

describe("matchesBoardSearch", () => {
  it.each(["", "  ", "ACM-12", "acm-12", "12", "#12", "subscribe"])(
    "matches %j",
    (search) => {
      expect(matchesBoardSearch(item, search)).toBe(true);
    },
  );

  it.each(["ACM-1", "BOB-12", "2", "112", "red"])(
    "does not match %j",
    (search) => {
      expect(matchesBoardSearch(item, search)).toBe(false);
    },
  );

  it("finds a number written in the comment too", () => {
    expect(
      matchesBoardSearch({ ticketId: "ACM-3", comment: "Step 12 fails" }, "12"),
    ).toBe(true);
  });
});
