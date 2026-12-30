import { describe, expect, it } from "vitest";
import { sumVoiceUsage, type VoiceUsageTotals } from "./sum-voice-usage";

const row = (overrides: Partial<VoiceUsageTotals>): VoiceUsageTotals => ({
  conversations: 1,
  turns: 1,
  inputTokens: 10,
  outputTokens: 5,
  cost: 0.5,
  unpricedTurns: 0,
  ...overrides,
});

describe("sumVoiceUsage", () => {
  it("adds the projects up", () => {
    expect(
      sumVoiceUsage([row({ turns: 3, unpricedTurns: 2 }), row({})]),
    ).toEqual({
      conversations: 2,
      turns: 4,
      inputTokens: 20,
      outputTokens: 10,
      cost: 1,
      unpricedTurns: 2,
    });
  });

  it("is zero without any", () => {
    expect(sumVoiceUsage([])).toMatchObject({ turns: 0, cost: 0 });
  });
});
