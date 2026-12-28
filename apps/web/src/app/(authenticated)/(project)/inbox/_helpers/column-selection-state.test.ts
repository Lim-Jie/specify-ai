import { describe, expect, it } from "vitest";
import { getColumnSelectionState } from "./column-selection-state";

describe("getColumnSelectionState", () => {
  it("is checked when every item is selected", () => {
    expect(getColumnSelectionState(["a", "b"], new Set(["a", "b"]))).toBe(true);
  });

  it("is mixed when only some items are selected", () => {
    expect(getColumnSelectionState(["a", "b"], new Set(["b"]))).toBe(
      "indeterminate",
    );
  });

  it("is unchecked when no item is selected", () => {
    expect(getColumnSelectionState(["a", "b"], new Set(["c"]))).toBe(false);
  });

  it("is unchecked when there is nothing to select", () => {
    expect(getColumnSelectionState([], new Set(["a"]))).toBe(false);
  });
});
