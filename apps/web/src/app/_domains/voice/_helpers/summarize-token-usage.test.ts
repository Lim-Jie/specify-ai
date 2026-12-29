import { describe, expect, it } from "vitest";
import {
  summarizeTokenUsage,
  type TokenUsageRow,
} from "./summarize-token-usage";

const MILLION = 1_000_000;

const opus: TokenUsageRow = {
  model: "claude-opus-5-5",
  turns: 1,
  inputTokens: MILLION,
  outputTokens: MILLION,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
  apiEquivalentUsd: 24,
};
const haiku: TokenUsageRow = {
  model: "claude-haiku-5-5",
  turns: 3,
  inputTokens: MILLION,
  outputTokens: 2 * MILLION,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
  apiEquivalentUsd: 1.1,
};

describe("summarizeTokenUsage", () => {
  it("prices what went in and what came out, in US dollars", () => {
    const usage = summarizeTokenUsage([opus]);

    expect(usage.inputCost).toBeCloseTo(4);
    expect(usage.outputCost).toBeCloseTo(20);
    expect(usage.cost).toBeCloseTo(24);
  });

  it("counts cached tokens as input, at their own price", () => {
    const usage = summarizeTokenUsage([
      {
        ...opus,
        inputTokens: 0,
        cacheReadTokens: 10 * MILLION,
        cacheCreationTokens: MILLION,
        apiEquivalentUsd: 2 + 8 + 20,
      },
    ]);

    expect(usage.inputTokens).toBe(11 * MILLION);
    expect(usage.cachedInputTokens).toBe(10 * MILLION);
    expect(usage.inputCost).toBeCloseTo(10);
    expect(usage.outputCost).toBeCloseTo(20);
  });

  it("adds up each model on its own, the dearest first", () => {
    const usage = summarizeTokenUsage([haiku, opus, haiku]);

    expect(usage.models.map(({ model }) => model)).toEqual([
      "claude-opus-5-5",
      "claude-haiku-5-5",
    ]);
    expect(usage.models[1]).toMatchObject({
      turns: 6,
      outputTokens: 4 * MILLION,
    });
    expect(usage.cost).toBeCloseTo(24 + 2.2);
    expect(usage.turns).toBe(7);
  });

  it("keeps the recorded cost of a model it has no price for", () => {
    const usage = summarizeTokenUsage([
      { ...opus, model: "claude-next", apiEquivalentUsd: 6 },
    ]);

    expect(usage.cost).toBeCloseTo(6);
    expect(usage.inputCost + usage.outputCost).toBeCloseTo(6);
  });

  it("counts the turns that a cost leaves out", () => {
    const usage = summarizeTokenUsage([
      opus,
      { ...opus, model: "gpt-6.1", turns: 1, apiEquivalentUsd: null },
      { ...opus, model: "gpt-6.1", turns: 5, unpricedTurns: 2 },
    ]);

    expect(usage).toMatchObject({ turns: 7, unpricedTurns: 3 });
    expect(usage.models).toMatchObject([
      { model: "claude-opus-5-5", unpricedTurns: 0 },
      { model: "gpt-6.1", turns: 6, unpricedTurns: 3 },
    ]);
  });

  it("is all zeros without usage", () => {
    expect(summarizeTokenUsage([])).toMatchObject({
      cost: 0,
      inputTokens: 0,
      models: [],
    });
  });
});
