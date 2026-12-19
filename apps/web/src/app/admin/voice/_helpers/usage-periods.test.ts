import { describe, expect, it } from "vitest";
import { startOfUsagePeriod } from "./usage-periods";

const NOW = new Date("2026-03-03T15:30:00.000Z");

describe("startOfUsagePeriod", () => {
  it.each([
    ["today", "2026-03-03T00:00:00.000Z"],
    ["7d", "2026-02-25T00:00:00.000Z"],
    ["30d", "2026-02-02T00:00:00.000Z"],
  ] as const)("starts %s at %s", (period, expected) => {
    expect(startOfUsagePeriod(period, NOW).toISOString()).toBe(expected);
  });
});
