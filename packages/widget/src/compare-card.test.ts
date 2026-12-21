import { describe, expect, it } from "vitest";
import type { SuggestedChange } from "@workspace/widget-core";

import { valueLines } from "./compare-card.js";

const change = (part: Partial<SuggestedChange>): SuggestedChange => ({
  kind: "style",
  selector: "h1",
  label: "heading",
  property: "font-size",
  before: "64px",
  after: "48px",
  ...part,
});

describe("valueLines", () => {
  it("gives each half its own value under the same name", () => {
    const changes = [change({})];
    expect(valueLines(changes, "before")).toEqual([
      { name: "Font size", value: "64px" },
    ]);
    expect(valueLines(changes, "after")).toEqual([
      { name: "Font size", value: "48px" },
    ]);
  });

  it("says which element a value is of, once there are several", () => {
    const changes = [change({}), change({ label: "link", after: "20px" })];
    expect(valueLines(changes, "after").map(({ name }) => name)).toEqual([
      "heading: Font size",
      "link: Font size",
    ]);
  });

  it("has nothing before for something that is added", () => {
    const added = change({
      kind: "add",
      label: "list",
      property: null,
      before: null,
      after: "<ol></ol>",
    });
    expect(valueLines([added], "before")).toEqual([]);
    expect(valueLines([added], "after")).toEqual([
      { name: "Added", value: "list" },
    ]);
  });
});
