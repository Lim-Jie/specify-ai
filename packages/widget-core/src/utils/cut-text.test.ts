import { expect, it } from "vitest";

import { cutText } from "./cut-text.js";

it("gives a text that fits as it is", () => {
  expect(cutText("Save \u{1F600}", 7)).toBe("Save \u{1F600}");
});

it("cuts a longer text at the length", () => {
  expect(cutText("Save changes", 4)).toBe("Save");
});

it("leaves out an emoji that the cut would halve", () => {
  expect(cutText("Save \u{1F600} now", 6)).toBe("Save ");
  expect(cutText("Save \u{1F600} now", 7)).toBe("Save \u{1F600}");
});
