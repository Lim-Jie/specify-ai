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
  "claude-opus-5-6": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 8 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 8 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 10 },
  "claude-opus-4-8": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 10 },
  "claude-opus-4-7": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 10 },
  "claude-sonnet-5-6": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 4 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 4 },
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 4 },
  "claude-haiku-5-5": {
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    cacheWrite: 0.2,
  },
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 16 },
  "claude-fable-5-1": {
    input: 10,
    output: 50,
    cacheRead: 0.25,
    cacheWrite: 20,
  },
  "claude-fable-5": { input: 10, output: 50, cacheRead: 1, cacheWrite: 20 },
};

/** What a model costs on the Claude API, or undefined for one priced nowhere here. */
export function findModelPrice(model: string): ModelPrice | undefined {
  return MODEL_PRICES[model];
}
