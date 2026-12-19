import { describe, expect, it } from "vitest";

import { changeWords, isColour } from "./change-words.js";

const CHANGE = { selector: "#a", label: 'button "Search"', property: null };

describe("changeWords", () => {
  it("names a look the way a person would", () => {
    const style = {
      ...CHANGE,
      kind: "style",
      before: "1",
      after: "2",
    } as const;
    expect(changeWords({ ...style, property: "border-radius" }).name).toBe(
      "Border radius",
    );
    expect(changeWords({ ...style, property: "color" }).name).toBe(
      "Text color",
    );
  });

  it("names the element for what is new or gone, not its HTML", () => {
    expect(
      changeWords({
        ...CHANGE,
        kind: "add",
        before: null,
        after: "<button>Search</button>",
      }),
    ).toEqual({ name: "Added", before: null, after: 'button "Search"' });
  });

  it("tells a colour from other values", () => {
    expect(isColour("#1F3D2B")).toBe(true);
    expect(isColour("transparent")).toBe(false);
  });
});
