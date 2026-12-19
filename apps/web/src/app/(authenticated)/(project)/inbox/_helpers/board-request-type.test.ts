import { describe, expect, it } from "vitest";
import { matchesBoardRequestType } from "./board-request-type";

describe("matchesBoardRequestType", () => {
  it("keeps every Feedback without a filter", () => {
    expect(matchesBoardRequestType({ requestType: null }, null)).toBe(true);
    expect(matchesBoardRequestType({ requestType: "both" }, null)).toBe(true);
  });

  it("keeps the exact type only", () => {
    expect(
      matchesBoardRequestType({ requestType: "frontend" }, "frontend"),
    ).toBe(true);
    expect(matchesBoardRequestType({ requestType: "both" }, "frontend")).toBe(
      false,
    );
    expect(matchesBoardRequestType({ requestType: null }, "backend")).toBe(
      false,
    );
  });

  it("finds the Feedback nobody classified", () => {
    expect(matchesBoardRequestType({ requestType: null }, "unclassified")).toBe(
      true,
    );
    expect(
      matchesBoardRequestType({ requestType: "both" }, "unclassified"),
    ).toBe(false);
  });
});
