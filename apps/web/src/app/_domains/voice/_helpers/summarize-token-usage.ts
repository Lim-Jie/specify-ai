type ModelPrice = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

// US dollars per million tokens on the Claude API. The agent keeps its cache
// for an hour, which is the dearer of the two writes.
const MODEL_PRICES: Record<string, ModelPrice> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 8 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 4 },
  "claude-haiku-5-5": {
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    cacheWrite: 0.2,
  },
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 16 },
};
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
  apiEquivalentUsd: number;
};

export type TokenUsageTotals = {
  turns: number;
  /** Cached tokens included. */
  inputTokens: number;
  /** The part of `inputTokens` that was read from the cache. */
  cachedInputTokens: number;
  outputTokens: number;
  /** In ringgit, at the price of each model on an API key. */
  inputCost: number;
  outputCost: number;
  cost: number;
};

const NO_USAGE: TokenUsageTotals = {
  turns: 0,
  inputTokens: 0,
  cachedInputTokens: 0,
  outputTokens: 0,
  inputCost: 0,
  outputCost: 0,
  cost: 0,
};

/**
 * Adds usage up, in all and per model, the dearest first. The cost of a turn
 * was fixed when it ran, by Claude Code; the prices here only split it between
 * what went in and what came out, so a later price never rewrites the past.
 */
export function summarizeTokenUsage(
  rows: readonly TokenUsageRow[],
  usdToMyr: number,
) {
  const byModel = new Map<string, TokenUsageTotals>();
  let total = NO_USAGE;

  for (const row of rows) {
    const totals = toTotals(row, usdToMyr);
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

function toTotals(row: TokenUsageRow, usdToMyr: number): TokenUsageTotals {
  const price = MODEL_PRICES[row.model] ?? DEFAULT_PRICE;
  const input =
    row.inputTokens * price.input +
    row.cacheReadTokens * price.cacheRead +
    row.cacheCreationTokens * price.cacheWrite;
  const output = row.outputTokens * price.output;
  const outputShare = input + output > 0 ? output / (input + output) : 0;
  const cost = row.apiEquivalentUsd * usdToMyr;

  return {
    turns: row.turns,
    inputTokens:
      row.inputTokens + row.cacheReadTokens + row.cacheCreationTokens,
    cachedInputTokens: row.cacheReadTokens,
    outputTokens: row.outputTokens,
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
    inputCost: a.inputCost + b.inputCost,
    outputCost: a.outputCost + b.outputCost,
    cost: a.cost + b.cost,
  };
}
