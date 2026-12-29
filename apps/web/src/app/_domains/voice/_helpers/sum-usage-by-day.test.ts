import { describe, expect, it } from "vitest";
import { sumUsageByDay } from "./sum-usage-by-day";

function usage(createdAt: string, apiEquivalentUsd: number) {
  return {
    createdAt: new Date(createdAt),
    model: "claude-opus-5-5",
    turns: 1,
    inputTokens: 10,
    outputTokens: 1,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    apiEquivalentUsd,
  };
}

describe("sumUsageByDay", () => {
  it("adds up each day in the reader's time zone, empty days included", () => {
    const days = sumUsageByDay({
      from: new Date("2026-12-18T16:00:00Z"),
      to: new Date("2026-12-21T16:00:00Z"),
      timeZone: "Asia/Kuala_Lumpur",
      rows: [
        // 23:59 on the 19th and 00:01 on the 20th in Kuala Lumpur.
        usage("2026-12-19T15:59:00Z", 1),
        usage("2026-12-19T16:01:00Z", 2),
        usage("2026-12-20T03:00:00Z", 3),
      ],
    });

    expect(days).toEqual([
      {
        day: "2026-12-19",
        cost: 1,
        turns: 1,
        unpricedTurns: 0,
        inputTokens: 10,
        outputTokens: 1,
      },
      {
        day: "2026-12-20",
        cost: 5,
        turns: 2,
        unpricedTurns: 0,
        inputTokens: 20,
        outputTokens: 2,
      },
      {
        day: "2026-12-21",
        cost: 0,
        turns: 0,
        unpricedTurns: 0,
        inputTokens: 0,
        outputTokens: 0,
      },
    ]);
  });

  it("lists a whole month once, also when the clocks change in it", () => {
    const days = sumUsageByDay({
      from: new Date("2026-03-01T05:00:00Z"),
      to: new Date("2026-04-01T04:00:00Z"),
      timeZone: "America/New_York",
      rows: [],
    }).map(({ day }) => day);

    expect(days).toHaveLength(31);
    expect(days[0]).toBe("2026-03-01");
    expect(days.at(-1)).toBe("2026-03-31");
  });

  it("counts both ends of a month that starts in the afternoon", () => {
    const days = sumUsageByDay({
      from: new Date("2026-12-05T14:30:00Z"),
      to: new Date("2026-12-07T14:30:00Z"),
      timeZone: "UTC",
      rows: [usage("2026-12-07T14:29:00Z", 1)],
    });

    expect(days.map(({ day }) => day)).toEqual([
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
    ]);
    expect(days.at(-1)?.cost).toBe(1);
  });
});
