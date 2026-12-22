import type { PlanUsage } from "./read-plan-usage";
import { isUsageLimitReached, type UsageLimitStatus } from "./usage-limits";

export type VoiceAllowance =
  | { allowed: true; reason: null; code: null }
  | {
      allowed: false;
      reason: string;
      code:
        | "DAILY_LIMIT_REACHED"
        | "MONTHLY_LIMIT_REACHED"
        | "SUBSCRIPTION_LIMIT_REACHED";
    };

type VoiceAllowanceFacts = {
  /** Null means no cap. */
  dailyTurnLimit: number | null;
  turnsToday: number;
  planUsage: PlanUsage | null;
  /** The Organization's own limits, or null when it has set none. */
  usageLimit: UsageLimitStatus | null;
  now: Date;
};

/**
 * Whether another turn may run: the plan's own limit first, then the
 * Organization's limits for the billing month, then the instance's daily one.
 */
export function decideVoiceAllowance({
  dailyTurnLimit,
  turnsToday,
  planUsage,
  usageLimit,
  now,
}: VoiceAllowanceFacts): VoiceAllowance {
  const resetsAt = findPlanReset(planUsage);
  if (resetsAt && resetsAt > now) {
    return {
      allowed: false,
      reason: `The assistant has reached its usage limit. Try again after ${formatReset(resetsAt, now)}.`,
      code: "SUBSCRIPTION_LIMIT_REACHED",
    };
  }

  if (usageLimit && isUsageLimitReached(usageLimit)) {
    return {
      allowed: false,
      reason: `The assistant has reached its limit for this billing month. Try again after ${formatReset(usageLimit.period.to, now)}.`,
      code: "MONTHLY_LIMIT_REACHED",
    };
  }

  if (dailyTurnLimit !== null && turnsToday >= dailyTurnLimit) {
    return {
      allowed: false,
      reason:
        "The assistant has reached today's limit. Try again after midnight UTC.",
      code: "DAILY_LIMIT_REACHED",
    };
  }

  return { allowed: true, reason: null, code: null };
}

// Only a turn refreshes the stored report, so a rejection with no known reset
// does not block: the assistant would never get to report a newer one.
function findPlanReset(planUsage: PlanUsage | null): Date | null {
  if (planUsage?.status !== "rejected") return null;

  const highest = Math.max(
    ...planUsage.windows.map(({ utilization }) => utilization),
  );
  // The full windows, or the fullest when rounding keeps all of them below 1:
  // a half-used weekly window must not hold back a finished five-hour one.
  const resets = planUsage.windows
    .filter(({ utilization }) => utilization >= Math.min(1, highest))
    .flatMap(({ resetsAt }) =>
      resetsAt ? [new Date(resetsAt).getTime()] : [],
    );

  return resets.length > 0 ? new Date(Math.max(...resets)) : null;
}

function formatReset(resetsAt: Date, now: Date): string {
  const sameDay =
    resetsAt.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
  const time = resetsAt.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
  if (sameDay) return `${time} UTC`;
  const day = resetsAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${time} UTC on ${day}`;
}
