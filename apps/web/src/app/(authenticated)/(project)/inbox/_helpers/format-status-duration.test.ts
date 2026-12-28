import { describe, expect, it } from "vitest";
import { formatStatusDuration } from "./format-status-duration";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const lasting = (milliseconds: number) => {
  const from = new Date(Date.UTC(2026, 11, 24, 9, 12));
  return formatStatusDuration(from, new Date(from.getTime() + milliseconds));
};

describe("formatStatusDuration", () => {
  it.each([
    [2 * HOUR, "2h"],
    [3 * DAY + 5 * HOUR, "3d 5h"],
    [3 * DAY, "3d"],
    [45 * MINUTE, "45m"],
    [2 * HOUR + 10 * MINUTE, "2h 10m"],
    [400 * DAY + 1 * HOUR, "400d 1h"],
  ])("writes %d ms as %s", (milliseconds, text) => {
    expect(lasting(milliseconds)).toBe(text);
  });

  it("leaves the minutes out once a day has passed", () => {
    expect(lasting(3 * DAY + 5 * HOUR + 59 * MINUTE)).toBe("3d 5h");
    expect(lasting(DAY + 59 * MINUTE)).toBe("1d");
  });

  it("says less than a minute for changes seconds apart, and never rounds up", () => {
    expect(lasting(12_000)).toBe("<1m");
    expect(lasting(MINUTE - 1)).toBe("<1m");
    expect(lasting(2 * MINUTE - 1)).toBe("1m");
  });
});
