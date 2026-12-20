import type { SuggestedChange } from "@workspace/voice-protocol";
import { describe, expect, it } from "vitest";

import { withoutReplaced } from "./replaced.js";

let count = 0;
const style = (
  selector: string,
  property: string,
  after = `${(count += 1)}px`,
): SuggestedChange => ({
  kind: "style",
  selector,
  label: "section",
  property,
  before: "0px",
  after,
});
const added: SuggestedChange = { ...style("main", ""), kind: "add" };
const comment = (
  id: string,
  changes: SuggestedChange[],
  madeOn: string[] = [],
) => ({ id, changes, madeOn });
const left = (...comments: ReturnType<typeof comment>[]) =>
  withoutReplaced(comments).map(({ id }) => id);

describe("withoutReplaced", () => {
  it("keeps the newest of two designs of one section, whole", () => {
    const first = comment("a", [style("main", "display"), added]);
    const second = comment("b", [style("main", "display"), added]);
    expect(left(first, second)).toEqual(["b"]);
  });

  it("takes a size and its limits for one thing", () => {
    const first = comment("a", [style("main", "height")]);
    expect(left(first, comment("b", [style("main", "min-height")]))).toEqual([
      "b",
    ]);
    expect(left(first, comment("c", [style("main", "max-width")]))).toEqual([
      "a",
      "c",
    ]);
  });

  it("keeps comments that go together", () => {
    const first = comment("a", [style("main", "color"), added]);
    const others = [
      comment("b", [style("main", "width"), added]),
      comment("c", [style("footer", "color")]),
    ];
    expect(left(first, ...others)).toEqual(["a", "b", "c"]);
  });

  it("keeps two that ask for the same", () => {
    const first = comment("a", [style("main", "color", "#fff")]);
    const second = comment("b", [style("main", "color", "#fff")]);
    expect(left(first, second)).toEqual(["a", "b"]);
  });

  it("keeps one that a newer one was written on top of", () => {
    const first = comment("a", [style("main", "color")]);
    const second = comment("b", [style("main", "color")], ["a"]);
    expect(left(first, second)).toEqual(["a", "b"]);
  });

  it("brings an older one back when its successor is itself replaced", () => {
    const first = comment("a", [style("h1", "color")]);
    const second = comment("b", [
      style("h1", "color"),
      style("main", "display"),
    ]);
    const third = comment("c", [style("main", "display")]);
    expect(left(first, second, third)).toEqual(["a", "c"]);
  });
});
