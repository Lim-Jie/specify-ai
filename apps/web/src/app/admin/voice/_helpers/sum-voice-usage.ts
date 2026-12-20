export type VoiceUsageTotals = {
  conversations: number;
  turns: number;
  /** Cached tokens included. */
  inputTokens: number;
  outputTokens: number;
  apiEquivalentUsd: number;
};

const NO_USAGE: VoiceUsageTotals = {
  conversations: 0,
  turns: 0,
  inputTokens: 0,
  outputTokens: 0,
  apiEquivalentUsd: 0,
};

export function sumVoiceUsage(rows: VoiceUsageTotals[]): VoiceUsageTotals {
  return rows.reduce(
    (sum, row) => ({
      conversations: sum.conversations + row.conversations,
      turns: sum.turns + row.turns,
      inputTokens: sum.inputTokens + row.inputTokens,
      outputTokens: sum.outputTokens + row.outputTokens,
      apiEquivalentUsd: sum.apiEquivalentUsd + row.apiEquivalentUsd,
    }),
    NO_USAGE,
  );
}
