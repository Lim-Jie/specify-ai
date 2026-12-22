import type { BillingPeriod } from "./billing-periods";

/** Caps on one billing month of an Organization's usage, each null while unset. */
export type UsageLimits = {
  costUsd: number | null;
  /** Cached tokens included, as the Usage page counts tokens in. */
  inputTokens: number | null;
  outputTokens: number | null;
};

export type UsageTotals = {
  costUsd: number;
  inputTokens: number;
  outputTokens: number;
};

/** The limits of the billing month `period`, and what it has used so far. */
export type UsageLimitStatus = {
  limits: UsageLimits;
  used: UsageTotals;
  period: BillingPeriod;
};

export const NO_USAGE_LIMITS: UsageLimits = {
  costUsd: null,
  inputTokens: null,
  outputTokens: null,
};

export function hasUsageLimit(limits: UsageLimits): boolean {
  return Object.values(limits).some((limit) => limit !== null);
}

/** Whether any limit that is set has been used up. */
export function isUsageLimitReached({
  limits,
  used,
}: UsageLimitStatus): boolean {
  return (Object.keys(limits) as (keyof UsageLimits)[]).some((key) => {
    const limit = limits[key];
    return limit !== null && used[key] >= limit;
  });
}
