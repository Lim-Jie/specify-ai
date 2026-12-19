import { describe, expect, it } from "vitest";
import {
  getSuggestedChangeName,
  readSuggestedChanges,
  type SuggestedChange,
} from "./suggested-changes";

const change: SuggestedChange = {
  kind: "style",
  selector: "#save",
  label: 'button "Save"',
  property: "color",
  before: "rgb(0, 0, 0)",
  after: "rgb(255, 102, 0)",
};

describe("readSuggestedChanges", () => {
  it("returns the stored changes", () => {
    expect(readSuggestedChanges([change])).toEqual([change]);
  });

  it.each([
    ["null", null],
    ["nothing", undefined],
    ["an unknown kind", [{ ...change, kind: "script" }]],
    ["something that is not a list", { changes: [change] }],
    ["too many", Array.from({ length: 41 }, () => change)],
  ])("returns none for %s", (_, stored) => {
    expect(readSuggestedChanges(stored)).toEqual([]);
  });
});

describe("getSuggestedChangeName", () => {
  it("names a style by its CSS property", () => {
    expect(getSuggestedChangeName(change)).toBe("color");
  });

  it.each([
    ["text", "Text"],
    ["move", "Position"],
    ["hide", "Visibility"],
    ["add", "New element"],
  ] as const)("names %s as %s", (kind, name) => {
    expect(getSuggestedChangeName({ kind, property: null })).toBe(name);
  });

  it("falls back on a style that names no property", () => {
    expect(getSuggestedChangeName({ kind: "style", property: null })).toBe(
      "Style",
    );
  });
});
