export type VoiceUsageTotals = {
  conversations: number;
  turns: number;
  /** Cached tokens included. */
  inputTokens: number;
  outputTokens: number;
  apiEquivalentUsd: number;
  /** Turns that spoke, and the time they took to start. */
  spokenTurns: number;
  firstTextMs: number;
};

const NO_USAGE: VoiceUsageTotals = {
  conversations: 0,
  turns: 0,
  inputTokens: 0,
  outputTokens: 0,
  apiEquivalentUsd: 0,
  spokenTurns: 0,
  firstTextMs: 0,
};

export function sumVoiceUsage(rows: VoiceUsageTotals[]): VoiceUsageTotals {
  return rows.reduce(
    (sum, row) => ({
      conversations: sum.conversations + row.conversations,
      turns: sum.turns + row.turns,
      inputTokens: sum.inputTokens + row.inputTokens,
      outputTokens: sum.outputTokens + row.outputTokens,
      apiEquivalentUsd: sum.apiEquivalentUsd + row.apiEquivalentUsd,
      spokenTurns: sum.spokenTurns + row.spokenTurns,
      firstTextMs: sum.firstTextMs + row.firstTextMs,
    }),
    NO_USAGE,
  );
}

/** Null when no turn spoke. A turn can end on an action alone. */
export function averageFirstTextMs({
  spokenTurns,
  firstTextMs,
}: VoiceUsageTotals): number | null {
  return spokenTurns > 0 ? firstTextMs / spokenTurns : null;
}
