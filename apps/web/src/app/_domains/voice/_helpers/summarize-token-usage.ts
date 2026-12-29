import { findModelPrice, type ModelPrice } from "./claude-model-prices";

// Splits the cost of a model priced nowhere here between what went in and out.
const DEFAULT_PRICE: ModelPrice = {
  input: 4,
  output: 20,
  cacheRead: 0.2,
  cacheWrite: 8,
};

/** One turn, or the sum of several turns on one model. */
export type TokenUsageRow = {
  model: string;
  turns: number;
  /** Neither read from the cache nor written to it. */
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  /** Null when the price of the model is not known. */
  apiEquivalentUsd: number | null;
  /** Of `turns`, for a sum. One turn without a cost counts by itself. */
  unpricedTurns?: number;
};

export type TokenUsageTotals = {
  turns: number;
  /** Cached tokens included. */
  inputTokens: number;
  /** The part of `inputTokens` that was read from the cache. */
  cachedInputTokens: number;
  outputTokens: number;
  /** How many turns the costs below leave out: their price is not known. */
  unpricedTurns: number;
  /** In US dollars, at the price of each model on an API key. */
  inputCost: number;
  outputCost: number;
  cost: number;
};

const NO_USAGE: TokenUsageTotals = {
  turns: 0,
  inputTokens: 0,
  cachedInputTokens: 0,
  outputTokens: 0,
  unpricedTurns: 0,
  inputCost: 0,
  outputCost: 0,
  cost: 0,
};

/**
 * Adds usage up, in all and per model, the dearest first. The cost of a turn
 * was fixed when it ran, by the voice agent; the prices here only split it between
 * what went in and what came out, so a later price never rewrites the past.
 */
export function summarizeTokenUsage(rows: readonly TokenUsageRow[]) {
  const byModel = new Map<string, TokenUsageTotals>();
  let total = NO_USAGE;

  for (const row of rows) {
    const totals = toTotals(row);
    total = add(total, totals);
    byModel.set(row.model, add(byModel.get(row.model) ?? NO_USAGE, totals));
  }

  return {
    ...total,
    models: [...byModel]
      .map(([model, totals]) => ({ model, ...totals }))
      .sort((a, b) => b.cost - a.cost),
  };
}

export type TokenUsageSummary = ReturnType<typeof summarizeTokenUsage>;

function toTotals(row: TokenUsageRow): TokenUsageTotals {
  const price = findModelPrice(row.model) ?? DEFAULT_PRICE;
  const input =
    row.inputTokens * price.input +
    row.cacheReadTokens * price.cacheRead +
    row.cacheCreationTokens * price.cacheWrite;
  const output = row.outputTokens * price.output;
  const outputShare = input + output > 0 ? output / (input + output) : 0;
  const cost = row.apiEquivalentUsd ?? 0;

  return {
    turns: row.turns,
    inputTokens:
      row.inputTokens + row.cacheReadTokens + row.cacheCreationTokens,
    cachedInputTokens: row.cacheReadTokens,
    outputTokens: row.outputTokens,
    unpricedTurns:
      row.unpricedTurns ?? (row.apiEquivalentUsd === null ? row.turns : 0),
    inputCost: cost * (1 - outputShare),
    outputCost: cost * outputShare,
    cost,
  };
}

function add(a: TokenUsageTotals, b: TokenUsageTotals): TokenUsageTotals {
  return {
    turns: a.turns + b.turns,
    inputTokens: a.inputTokens + b.inputTokens,
    cachedInputTokens: a.cachedInputTokens + b.cachedInputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    unpricedTurns: a.unpricedTurns + b.unpricedTurns,
    inputCost: a.inputCost + b.inputCost,
    outputCost: a.outputCost + b.outputCost,
    cost: a.cost + b.cost,
  };
}
