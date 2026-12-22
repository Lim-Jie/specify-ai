import { describe, expect, it } from "vitest";

import {
  NO_USAGE,
  parsePlan,
  usageSince,
  usageTotals,
} from "./claude-usage.js";

function model(inputTokens: number, outputTokens: number) {
  return {
    inputTokens,
    outputTokens,
    cacheReadInputTokens: inputTokens * 10,
    cacheCreationInputTokens: inputTokens * 2,
    webSearchRequests: 0,
    costUSD: 0,
    contextWindow: 200_000,
    maxOutputTokens: 32_000,
  };
}

describe("usage", () => {
  it("adds up every model", () => {
    const totals = usageTotals({
      modelUsage: { opus: model(10, 20), haiku: model(1, 2) },
      totalCostUsd: 0.5,
    });
    expect(totals).toEqual({
      inputTokens: 11,
      outputTokens: 22,
      cacheReadTokens: 110,
      cacheCreationTokens: 22,
      apiEquivalentUsd: 0.5,
    });
  });

  it("reports only what the turn added to the running total", () => {
    const first = usageTotals({
      modelUsage: { opus: model(10, 20) },
      totalCostUsd: 0.25,
    });
    const second = usageTotals({
      modelUsage: { opus: model(15, 50) },
      totalCostUsd: 0.75,
    });
    expect(usageSince(NO_USAGE, first)).toEqual(first);
    expect(usageSince(first, second)).toEqual({
      inputTokens: 5,
      outputTokens: 30,
      cacheReadTokens: 50,
      cacheCreationTokens: 10,
      apiEquivalentUsd: 0.5,
    });
  });

  it("takes a smaller total as a fresh count", () => {
    const before = usageTotals({
      modelUsage: { opus: model(100, 200) },
      totalCostUsd: 2,
    });
    const now = usageTotals({
      modelUsage: { opus: model(3, 4) },
      totalCostUsd: 0.1,
    });
    expect(usageSince(before, now)).toEqual(now);
  });
});

describe("parsePlan", () => {
  it("reads the windows Claude Code sends", () => {
    const plan = parsePlan({
      status: "allowed",
      resetsAt: 1_797_894_000,
      rateLimitType: "seven_day",
      unifiedWindows: {
        seven_day: {
          utilization: 0.65,
          resetsAt: 1_797_894_000,
          status: "allowed",
        },
        five_hour: { utilization: 0.1 },
      },
    });
    expect(plan).toEqual({
      status: "allowed",
      windows: [
        {
          name: "seven_day",
          utilization: 0.65,
          resetsAt: "2026-12-21T23:00:00.000Z",
        },
        { name: "five_hour", utilization: 0.1, resetsAt: null },
      ],
    });
  });

  it("keeps the status when the windows are missing or changed shape", () => {
    expect(parsePlan({ status: "rejected" })).toEqual({
      status: "rejected",
      windows: [],
    });
    expect(
      parsePlan({ status: "allowed", unifiedWindows: { five_hour: "half" } }),
    ).toEqual({ status: "allowed", windows: [] });
    expect(parsePlan({ status: "allowed", unifiedWindows: [1] })).toEqual({
      status: "allowed",
      windows: [],
    });
  });

  it("gives nothing for an event it does not know", () => {
    expect(parsePlan({ status: "paused" })).toBeUndefined();
    expect(parsePlan(null)).toBeUndefined();
  });

  it("takes a rejection without windows as full until the SDK's reset", () => {
    const now = Date.parse("2026-12-22T10:00:00Z");
    const resetsAt = Date.parse("2026-12-22T14:00:00Z") / 1000;
    expect(
      parsePlan(
        { status: "rejected", rateLimitType: "five_hour", resetsAt },
        now,
      ),
    ).toEqual({
      status: "rejected",
      windows: [
        {
          name: "five_hour",
          utilization: 1,
          resetsAt: "2026-12-22T14:00:00.000Z",
        },
      ],
    });
  });

  it("ignores a reset further away than any window, as misread", () => {
    const now = Date.parse("2026-12-22T10:00:00Z");
    // Milliseconds read as seconds would put the reset millennia ahead.
    const resetsAt = Date.parse("2026-12-22T14:00:00Z");
    expect(parsePlan({ status: "rejected", resetsAt }, now)).toEqual({
      status: "rejected",
      windows: [],
    });
  });
});
