import { splitComment } from "@workspace/widget-core";
import { describe, expect, it } from "vitest";
import { isTitleKept, joinFeedbackText } from "./feedback-text";

describe("joinFeedbackText", () => {
  it("puts the description under the title", () => {
    expect(
      joinFeedbackText({
        title: "Make the footer darker. It fades",
        description: "It is hard to read.\n\nOn a phone too.",
      }),
    ).toBe(
      "Make the footer darker. It fades\nIt is hard to read.\n\nOn a phone too.",
    );
  });

  it("leaves a title alone when there is no description", () => {
    expect(joinFeedbackText({ title: "Typo", description: "" })).toBe("Typo");
  });

  it("gives back the parts of a text that was split", () => {
    const parts = splitComment("Use a menu icon\n\nReplace the links.");
    expect(splitComment(joinFeedbackText(parts))).toEqual(parts);
  });
});

describe("isTitleKept", () => {
  it("keeps any title that has a description", () => {
    expect(
      isTitleKept({ title: "Too dark. Make it lighter", description: "Why." }),
    ).toBe(true);
  });

  it("keeps a title of one sentence on its own", () => {
    expect(
      isTitleKept({ title: "Make the footer darker.", description: "" }),
    ).toBe(true);
  });

  it("does not keep two sentences on their own", () => {
    expect(
      isTitleKept({
        title: "Make the footer darker. It fades out now.",
        description: "",
      }),
    ).toBe(false);
  });
});
