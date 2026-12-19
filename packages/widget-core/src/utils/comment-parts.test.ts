import { describe, expect, it } from "vitest";

import { splitComment } from "./comment-parts.js";

describe("splitComment", () => {
  it("takes the first line as the title", () => {
    expect(
      splitComment("Use a menu icon\n\nReplace the links. Keep the order."),
    ).toEqual({
      title: "Use a menu icon",
      description: "Replace the links. Keep the order.",
    });
  });

  it("takes the first sentence of a single paragraph", () => {
    expect(splitComment("Make the footer darker. It fades out now.")).toEqual({
      title: "Make the footer darker.",
      description: "It fades out now.",
    });
  });

  it("does not stop at an abbreviation or a number", () => {
    expect(splitComment("Use a menu, e.g. an icon of 1.5 rem.")).toEqual({
      title: "Use a menu, e.g. an icon of 1.5 rem.",
      description: "",
    });
  });

  it("keeps a short comment whole", () => {
    expect(splitComment("  Typo ")).toEqual({ title: "Typo", description: "" });
    expect(splitComment("")).toEqual({ title: "", description: "" });
  });
});
