import { describe, expect, it } from "vitest";
import { formatShortCount } from "./format-short-count";

describe("formatShortCount", () => {
  it.each([
    { count: 0, short: "0" },
    { count: 100, short: "100" },
    { count: 999, short: "999" },
    { count: 1000, short: "1k" },
    { count: 1543, short: "1.5k" },
    { count: 15_430, short: "15k" },
    { count: 154_300, short: "154k" },
    { count: 1_540_000, short: "1.5M" },
  ])("shows $count as $short", ({ count, short }) => {
    expect(formatShortCount(count)).toBe(short);
  });
});
