import type { ProviderMetadata } from "ai";
import { z } from "zod";

const Prices = z.object({
  openrouter: z
    .object({ usage: z.object({ cost: z.number().nonnegative() }) })
    .optional()
    .catch(undefined),
  xai: z
    .object({ costInUsdTicks: z.number().nonnegative() })
    .optional()
    .catch(undefined),
});
/** xAI counts in these. */
const TICKS_PER_USD = 10_000_000_000;

/** In dollars, or null: only two providers say what an answer costs. */
export function readPrice(metadata: ProviderMetadata | undefined) {
  const { data } = Prices.safeParse(metadata ?? {});
  if (data?.openrouter) return data.openrouter.usage.cost;
  return data?.xai ? data.xai.costInUsdTicks / TICKS_PER_USD : null;
}
