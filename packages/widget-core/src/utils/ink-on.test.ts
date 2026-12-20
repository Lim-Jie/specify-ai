import { describe, expect, it } from "vitest";

import { inkOn } from "./ink-on.js";

describe("inkOn", () => {
  it.each(["#02527E", "#16a34a", "#000", " #7c3aed "])(
    "writes in white on %s",
    (color) => {
      expect(inkOn(color)).toBe("#ffffff");
    },
  );

  it.each(["#a5d8f6", "#FFF", "#facc15"])("writes in dark on %s", (color) => {
    expect(inkOn(color)).toBe("#18181b");
  });

  it.each(["rebeccapurple", "rgb(1 2 3)", "#12345", ""])(
    "keeps to white on %j, which it cannot read",
    (color) => {
      expect(inkOn(color)).toBe("#ffffff");
    },
  );
});
