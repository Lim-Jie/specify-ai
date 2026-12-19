import { expect, test } from "vitest";

import { UnansweredLines } from "./unanswered-lines.js";

test("makes one line of what is spoken before the assistant reacts", () => {
  const lines = new UnansweredLines();
  lines.add({ text: "Change the color.", at: 1, isSpoken: true });
  lines.add({ text: "Of the header.", at: 2, isSpoken: true });
  expect(lines.take()).toMatchObject([
    { text: "Change the color of the header.", at: 1 },
  ]);
  lines.add({ text: "And the footer.", at: 3, isSpoken: true });
  expect(lines.take()).toMatchObject([{ text: "And the footer.", at: 3 }]);
});

test("keeps each typed message on its own", () => {
  const lines = new UnansweredLines();
  lines.add({ text: "Hello", at: 1, isSpoken: false });
  lines.add({ text: "Anyone there", at: 2, isSpoken: false });
  lines.add({ text: "Can you hear me?", at: 3, isSpoken: true });
  expect(lines.take()).toHaveLength(3);
});
