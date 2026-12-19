import { startOfUtcDay } from "@/app/_domains/voice";

export const USAGE_PERIODS = ["today", "7d", "30d"] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];

const DAYS: Record<UsagePeriod, number> = { today: 1, "7d": 7, "30d": 30 };

/** The start of the period's first UTC day. Today counts as one of its days. */
export function startOfUsagePeriod(period: UsagePeriod, now: Date): Date {
  const start = startOfUtcDay(now);
  start.setUTCDate(start.getUTCDate() - (DAYS[period] - 1));
  return start;
}
