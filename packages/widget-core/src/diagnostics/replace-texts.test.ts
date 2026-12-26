import { describe, expect, it } from "vitest";

import { replaceTexts } from "./replace-texts.js";

const replace = (text: string, known: [from: string, to: string][]) =>
  replaceTexts(known)(text);

describe("replaceTexts", () => {
  it.each([
    ["the start, the middle and the end", "ab-ab-ab", "1-1-1"],
    ["one right after another", "ababcd", "112"],
    ["the longest where one starts with another", "abcde", "3"],
    ["the longest where one holds another", "xabcdy", "4"],
    ["one after the start of another", "aabcab", "a1c1"],
    ["nothing", "acbd", "acbd"],
    ["an empty text", "", ""],
  ])("finds %s", (_, text, safe) => {
    const known: [string, string][] = [
      ["ab", "1"],
      ["cd", "2"],
      ["abcde", "3"],
      ["xabcdy", "4"],
    ];
    expect(replace(text, known)).toBe(safe);
  });

  it("hides two that overlap as one", () => {
    const known: [string, string][] = [
      ["4f1a9c0be27d", "[a]"],
      ["e27dc81e728d", "[b]"],
    ];
    expect(replace("id 4f1a9c0be27dc81e728d.", known)).toBe("id [redacted].");
  });

  it("puts a replacement in as it is written", () => {
    expect(replace("a $& b", [["$&", "$1"]])).toBe("a $1 b");
  });

  it("finds what a search for each of them finds", () => {
    // Texts of two letters overlap and hold one another as often as they can.
    let seed = 7;
    const next = (below: number) =>
      (seed = (seed * 48_271) % 2_147_483_647) % below;
    const random = (length: number) =>
      Array.from({ length }, () => "ab"[next(2)]).join("");
    for (let round = 0; round < 300; round += 1) {
      const known = Array.from({ length: 4 }, () => random(2 + next(4)));
      const text = random(30);
      const hidden = Array.from(text, () => false);
      for (const from of known) {
        for (let at = text.indexOf(from); at !== -1; ) {
          hidden.fill(true, at, at + from.length);
          at = text.indexOf(from, at + 1);
        }
      }
      const kept = [...text].filter((_, at) => !hidden[at]).join("");
      const safe = replace(
        text,
        known.map((from) => [from, "-"]),
      );
      expect(safe.replace(/-|\[redacted\]/g, "")).toBe(kept);
    }
  });

  it("looks for the latest ones when it is told more than it can hold", () => {
    const long = Array.from({ length: 300 }, (_, i): [string, string] => [
      `${i}-${"x".repeat(900)}`,
      "-",
    ]);
    const latest = `latest-${"y".repeat(900)}`;
    expect(replace(`${latest} 4f1a9c0be27d`, [...long, [latest, "1"]])).toBe(
      "1 4f1a9c0be27d",
    );
  });

  it("keeps many finds apart while a longer one may still take their place", () => {
    const short = "?otp=1";
    const known: [string, string][] = [
      [short, "-"],
      [`/${short.repeat(12_000)}y`, "+"],
    ];
    const text = `/${short.repeat(12_000)}z`.repeat(20);
    expect(replace(text, known)).toBe(`/${"-".repeat(12_000)}z`.repeat(20));
  });

  // One text at a time, or a pattern that backtracks, takes minutes for these.
  it.each([
    [
      "many texts that start alike",
      Array.from({ length: 300 }, (_, i) => `${"a".repeat(i)}b`),
    ],
    [
      "a text that repeats itself",
      [`${"a".repeat(40_000)}b${"a".repeat(40_000)}`],
    ],
  ])("takes one pass for %s", (_, froms) => {
    const text = "a".repeat(1_000_000);
    expect(
      replace(
        text,
        froms.map((from) => [from, "-"]),
      ),
    ).toBe(text);
  });
});
