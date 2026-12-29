import type { RecordUsage } from "@workspace/voice-protocol";
import { z } from "zod";

export type UsedTokens = Pick<
  RecordUsage,
  | "inputTokens"
  | "outputTokens"
  | "cacheReadTokens"
  | "cacheCreationTokens"
  | "apiEquivalentUsd"
>;

/** xAI counts money in these. */
const TICKS_PER_USD = 1e10;

const Count = z.number().int().nonnegative().catch(0).default(0);

/** Of one answer of the model. Its input leaves out what was cached. */
export const CallUsageSchema = z
  .object({
    input_tokens: Count,
    output_tokens: Count,
    cache_read_input_tokens: Count,
    cache_creation_input_tokens: Count,
  })
  .transform(
    (usage): UsedTokens => ({
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
      cacheReadTokens: usage.cache_read_input_tokens,
      cacheCreationTokens: usage.cache_creation_input_tokens,
      apiEquivalentUsd: null,
    }),
  );

/** Of a whole turn. Its input counts what was cached as well. */
export const TurnUsageSchema = z
  .object({
    inputTokens: Count,
    outputTokens: Count,
    cachedReadTokens: Count,
    cacheCreationTokens: Count,
    costUsdTicks: z.number().nonnegative().optional().catch(undefined),
    costIsPartial: z.boolean().optional().catch(undefined),
  })
  .transform(
    (usage): UsedTokens => ({
      inputTokens: Math.max(0, usage.inputTokens - usage.cachedReadTokens),
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cachedReadTokens,
      cacheCreationTokens: usage.cacheCreationTokens,
      apiEquivalentUsd:
        usage.costUsdTicks === undefined || usage.costIsPartial
          ? null
          : usage.costUsdTicks / TICKS_PER_USD,
    }),
  );

/** Null when there is nothing to add up. The price is, once a part has none. */
export function sumUsage(parts: UsedTokens[]): UsedTokens | null {
  if (parts.length === 0) return null;
  return parts.reduce((sum, part) => ({
    inputTokens: sum.inputTokens + part.inputTokens,
    outputTokens: sum.outputTokens + part.outputTokens,
    cacheReadTokens: sum.cacheReadTokens + part.cacheReadTokens,
    cacheCreationTokens: sum.cacheCreationTokens + part.cacheCreationTokens,
    apiEquivalentUsd:
      sum.apiEquivalentUsd === null || part.apiEquivalentUsd === null
        ? null
        : sum.apiEquivalentUsd + part.apiEquivalentUsd,
  }));
}
