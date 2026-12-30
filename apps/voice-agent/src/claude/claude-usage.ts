import type { ModelUsage } from "@anthropic-ai/claude-agent-sdk";
import type { RecordUsage } from "@workspace/voice-protocol";
import { z } from "zod";

export type UsageTotals = Pick<
  RecordUsage,
  "inputTokens" | "outputTokens" | "cacheReadTokens" | "cacheCreationTokens"
> & {
  /** Claude Code always knows the price of its models. */
  apiEquivalentUsd: number;
};

export const NO_USAGE: UsageTotals = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
  apiEquivalentUsd: 0,
};

type Reported = {
  modelUsage: Record<string, ModelUsage>;
  totalCostUsd: number;
};

/** Claude Code reports running totals per model, for the session so far. */
export function usageTotals({ modelUsage, totalCostUsd }: Reported) {
  return Object.values(modelUsage).reduce<UsageTotals>(
    (sum, model) => ({
      ...sum,
      inputTokens: sum.inputTokens + model.inputTokens,
      outputTokens: sum.outputTokens + model.outputTokens,
      cacheReadTokens: sum.cacheReadTokens + model.cacheReadInputTokens,
      cacheCreationTokens:
        sum.cacheCreationTokens + model.cacheCreationInputTokens,
    }),
    { ...NO_USAGE, apiEquivalentUsd: totalCostUsd },
  );
}

/**
 * What one turn used. The totals only ever grow, so a smaller one means Claude
 * Code started counting again: all of it is then new.
 */
export function usageSince(before: UsageTotals, now: UsageTotals): UsageTotals {
  const restarted =
    now.apiEquivalentUsd < before.apiEquivalentUsd ||
    now.outputTokens < before.outputTokens;
  const base = restarted ? NO_USAGE : before;
  return {
    inputTokens: Math.max(0, now.inputTokens - base.inputTokens),
    outputTokens: Math.max(0, now.outputTokens - base.outputTokens),
    cacheReadTokens: Math.max(0, now.cacheReadTokens - base.cacheReadTokens),
    cacheCreationTokens: Math.max(
      0,
      now.cacheCreationTokens - base.cacheCreationTokens,
    ),
    apiEquivalentUsd: Math.max(0, now.apiEquivalentUsd - base.apiEquivalentUsd),
  };
}

const RateLimitInfoSchema = z.object({
  status: z.enum(["allowed", "allowed_warning", "rejected"]),
  // In the SDK's types: the window this report is about, and its reset.
  rateLimitType: z.string().optional().catch(undefined),
  resetsAt: z.number().optional().catch(undefined),
  // Not in the SDK's types: read as a bonus, never relied on.
  unifiedWindows: z.record(z.string(), z.unknown()).optional().catch(undefined),
});

/** A plan's longest window: a reset further away than this is misread. */
const LONGEST_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const WindowSchema = z.object({
  utilization: z.number(),
  /** Unix seconds. */
  resetsAt: z.number().nullish(),
});

/** The plan's own limits, from a `rate_limit_event`. */
export function parsePlan(
  rateLimitInfo: unknown,
  now = Date.now(),
): RecordUsage["plan"] {
  const info = RateLimitInfoSchema.safeParse(rateLimitInfo);
  if (!info.success) return undefined;
  const windows = Object.entries(info.data.unifiedWindows ?? {}).flatMap(
    ([name, value]) => {
      const window = WindowSchema.safeParse(value);
      if (!window.success) return [];
      const { utilization, resetsAt } = window.data;
      return [{ name, utilization, resetsAt: toIsoDate(resetsAt) }];
    },
  );
  return {
    status: info.data.status,
    windows: windows.length > 0 ? windows : fullWindow(info.data, now),
  };
}

/**
 * Without `unifiedWindows`, a rejection still says in the SDK's own fields
 * which window is full and when it resets, so the limit can hold until then.
 */
function fullWindow(
  { status, rateLimitType, resetsAt }: z.infer<typeof RateLimitInfoSchema>,
  now: number,
) {
  if (status !== "rejected") return [];
  const resets = toIsoDate(resetsAt);
  if (!resets || Date.parse(resets) - now > LONGEST_WINDOW_MS) return [];
  return [{ name: rateLimitType ?? "limit", utilization: 1, resetsAt: resets }];
}

function toIsoDate(unixSeconds: number | null | undefined) {
  if (unixSeconds == null) return null;
  const date = new Date(unixSeconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
