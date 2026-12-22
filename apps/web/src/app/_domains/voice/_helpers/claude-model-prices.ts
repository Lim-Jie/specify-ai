/** US dollars per million tokens. */
export type ModelPrice = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

// The Claude API's prices. The agent keeps its cache for an hour, which is the
// dearer of the two writes.
const MODEL_PRICES: Partial<Record<string, ModelPrice>> = {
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

/** What a model costs on the Claude API, or undefined for one priced nowhere here. */
export function findModelPrice(model: string): ModelPrice | undefined {
  return MODEL_PRICES[model];
}
