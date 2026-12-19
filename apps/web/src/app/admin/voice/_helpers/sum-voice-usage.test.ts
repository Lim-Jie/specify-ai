import { describe, expect, it } from "vitest";
import {
  averageFirstTextMs,
  sumVoiceUsage,
  type VoiceUsageTotals,
} from "./sum-voice-usage";

const row = (overrides: Partial<VoiceUsageTotals>): VoiceUsageTotals => ({
  conversations: 1,
  turns: 1,
  inputTokens: 10,
  outputTokens: 5,
  apiEquivalentUsd: 0.5,
  spokenTurns: 1,
  firstTextMs: 1000,
  ...overrides,
});

describe("sumVoiceUsage", () => {
  it("weighs the average by turn, not by project", () => {
    const total = sumVoiceUsage([
      row({ turns: 3, spokenTurns: 3, firstTextMs: 3000 }),
      row({ firstTextMs: 5000 }),
    ]);

    expect(total).toMatchObject({
      conversations: 2,
      turns: 4,
      inputTokens: 20,
    });
    expect(averageFirstTextMs(total)).toBe(2000);
  });

  it("has no average when nothing was said", () => {
    expect(averageFirstTextMs(sumVoiceUsage([]))).toBeNull();
  });
});
