import { describe, expect, it } from "vitest";
import {
  hasUsageLimit,
  isUsageLimitReached,
  NO_USAGE_LIMITS,
} from "./usage-limits";

const PERIOD = {
  from: new Date("2026-12-01T00:00:00.000Z"),
  to: new Date("2027-01-01T00:00:00.000Z"),
};
const used = { costUsd: 10, inputTokens: 2_000_000, outputTokens: 50_000 };

describe("hasUsageLimit", () => {
  it("is true once any one limit is set", () => {
    expect(hasUsageLimit(NO_USAGE_LIMITS)).toBe(false);
    expect(hasUsageLimit({ ...NO_USAGE_LIMITS, outputTokens: 1 })).toBe(true);
  });
});

describe("isUsageLimitReached", () => {
  it.each([
    ["cost", { costUsd: 10 }, true],
    ["cost", { costUsd: 10.01 }, false],
    ["tokens in", { inputTokens: 2_000_000 }, true],
    ["tokens out", { outputTokens: 50_001 }, false],
  ])("with a %s limit of %o", (_, limit, reached) => {
    expect(
      isUsageLimitReached({
        limits: { ...NO_USAGE_LIMITS, ...limit },
        used,
        period: PERIOD,
      }),
    ).toBe(reached);
  });

  it("is reached when any one of several limits is", () => {
    expect(
      isUsageLimitReached({
        limits: { costUsd: 100, inputTokens: 1_000_000, outputTokens: null },
        used,
        period: PERIOD,
      }),
    ).toBe(true);
  });

  it("ignores the usage of a limit that is not set", () => {
    expect(
      isUsageLimitReached({ limits: NO_USAGE_LIMITS, used, period: PERIOD }),
    ).toBe(false);
  });
});
