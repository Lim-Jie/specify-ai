import { describe, expect, it } from "vitest";

import { CallUsageSchema, sumUsage, TurnUsageSchema } from "./grok-usage.js";

describe("TurnUsageSchema", () => {
  it("takes what was cached out of the input", () => {
    const usage = { inputTokens: 100, outputTokens: 10, cachedReadTokens: 40 };
    expect(TurnUsageSchema.parse(usage)).toEqual({
      inputTokens: 60,
      outputTokens: 10,
      cacheReadTokens: 40,
      cacheCreationTokens: 0,
      apiEquivalentUsd: null,
    });
  });

  it("reads the price only when it covers the whole turn", () => {
    const cost = { costUsdTicks: 25_000_000 };
    expect(TurnUsageSchema.parse(cost).apiEquivalentUsd).toBe(0.0025);
    expect(
      TurnUsageSchema.parse({ ...cost, costIsPartial: true }).apiEquivalentUsd,
    ).toBeNull();
  });
});

describe("sumUsage", () => {
  const call = CallUsageSchema.parse({
    input_tokens: 60,
    output_tokens: 10,
    cache_read_input_tokens: 40,
  });

  it("is null when nothing was used", () => {
    expect(sumUsage([])).toBeNull();
  });

  it("adds up, without a price once a part has none", () => {
    expect(sumUsage([call, { ...call, apiEquivalentUsd: 1 }])).toEqual({
      inputTokens: 120,
      outputTokens: 20,
      cacheReadTokens: 80,
      cacheCreationTokens: 0,
      apiEquivalentUsd: null,
    });
  });
});
