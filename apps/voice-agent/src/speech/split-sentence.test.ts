import { describe, expect, it } from "vitest";

import { splitSentence } from "./split-sentence.js";

describe("splitSentence", () => {
  it("keeps a short sentence whole", () => {
    const sentence = "Sure, I can do that. ";
    expect(splitSentence(sentence)).toEqual(["Sure, I can do that."]);
  });

  it("cuts a long one at its commas and loses nothing", () => {
    const sentence =
      "The header has the Acme Store link on the left, and Shop, About and Cart, which shows two items, on the right.";
    const pieces = splitSentence(sentence);
    expect(pieces).toEqual([
      "The header has the Acme Store link on the left, and Shop,",
      "About and Cart, which shows two items, on the right.",
    ]);
    expect(pieces.join(" ")).toBe(sentence);
  });

  it("leaves a long sentence without commas alone", () => {
    const sentence = "word ".repeat(40).trim();
    expect(splitSentence(sentence)).toEqual([sentence]);
  });

  it("gives nothing for a blank", () => {
    expect(splitSentence("  ")).toEqual([]);
  });
});
