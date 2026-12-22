import { prisma } from "@workspace/db";
import { listBillingPeriods } from "../_helpers/billing-periods";
import {
  hasUsageLimit,
  type UsageLimits,
  type UsageLimitStatus,
} from "../_helpers/usage-limits";

/**
 * The Organization's limits for the billing month under way, with what its
 * Projects have used of it, or null when it has set no limit. The month
 * follows the server's time zone, the one the limits are held to.
 */
export async function getUsageLimitStatus(
  { organizationId }: { organizationId: string },
  db: Pick<typeof prisma, "usageSettings" | "voiceUsage"> = prisma,
): Promise<UsageLimitStatus | null> {
  const settings = await db.usageSettings.findUnique({
    where: { organizationId },
    select: {
      billingStartsAt: true,
      costLimitUsd: true,
      inputTokenLimit: true,
      outputTokenLimit: true,
    },
  });
  const limits: UsageLimits = {
    costUsd: settings?.costLimitUsd ?? null,
    inputTokens: toNumber(settings?.inputTokenLimit),
    outputTokens: toNumber(settings?.outputTokenLimit),
  };
  if (!hasUsageLimit(limits)) return null;

  const [period] = listBillingPeriods({
    startsAt: settings?.billingStartsAt ?? null,
    firstUsageAt: null,
    now: new Date(),
  });
  const { _sum: sum } = await db.voiceUsage.aggregate({
    where: {
      project: { organizationId },
      createdAt: { gte: period.from, lt: period.to },
    },
    _sum: {
      inputTokens: true,
      outputTokens: true,
      cacheReadTokens: true,
      cacheCreationTokens: true,
      apiEquivalentUsd: true,
    },
  });

  return {
    limits,
    used: {
      costUsd: sum.apiEquivalentUsd ?? 0,
      inputTokens:
        (sum.inputTokens ?? 0) +
        (sum.cacheReadTokens ?? 0) +
        (sum.cacheCreationTokens ?? 0),
      outputTokens: sum.outputTokens ?? 0,
    },
    period,
  };
}

function toNumber(limit: bigint | null | undefined): number | null {
  return limit === null || limit === undefined ? null : Number(limit);
}

export type GetUsageLimitStatusOutput = Awaited<
  ReturnType<typeof getUsageLimitStatus>
>;
