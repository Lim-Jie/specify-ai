import { expect, test } from "vitest";

import { joinSpeech } from "./join-speech.js";

/** How a recogniser marks a sentence that breaks off. */
const DASH = String.fromCodePoint(0x2014);

test.each([
  [
    "I feel like I want to change it to, uh,.  Like the.  Color themes of the site.",
    "I feel like I want to change it to, uh, like the color themes of the site.",
  ],
  [
    "Um, I want you to change the color.  Of a button design.  Is that possible?",
    "Um, I want you to change the color of a button design. Is that possible?",
  ],
  [
    `The footer should, um${DASH}  Be a bit lighter. And${DASH}  Have more space.`,
    "The footer should, um be a bit lighter. And have more space.",
  ],
  ["I want the menu to...  I'm not sure.", "I want the menu to I'm not sure."],
  ["Move it next to the.  FAQ link.", "Move it next to the FAQ link."],
  ["Make it green.  Then send it.", "Make it green. Then send it."],
  ["Can you do that?  Or is it hard?", "Can you do that? Or is it hard?"],
  ["Make the button.  dark green.", "Make the button dark green."],
  ["Um, and.  I want it.", "Um, and I want it."],
  ["Hello there, um, I.  Want to wait.", "Hello there, um, I want to wait."],
  ["Make it bigger.", "Make it bigger."],
  ["  ", ""],
])("reads %j as %j", (heard, read) => {
  expect(joinSpeech(heard)).toBe(read);
});

test("joins turns like the pieces of one", () => {
  expect(joinSpeech("Change the color.", "Of the header.")).toBe(
    "Change the color of the header.",
  );
  expect(joinSpeech("", "Yes.")).toBe("Yes.");
});
