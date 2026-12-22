import {
  isUsageLimitReached,
  NO_USAGE_LIMITS,
} from "@/app/_domains/voice/_helpers/usage-limits";
import { getUsageLimitStatus } from "@/app/_domains/voice/_services/get-usage-limit-status";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetUsageLimitsInput } from "./get-usage-limits.schema";

/** The Organization's limits, and how much of this billing month is used. */
export async function getUsageLimits(
  { organizationId, userId }: GetUsageLimitsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { role: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const status = await getUsageLimitStatus({ organizationId }, db);

  return {
    limits: status?.limits ?? NO_USAGE_LIMITS,
    // Null while no limit is set.
    month: status && {
      period: status.period,
      used: status.used,
      isReached: isUsageLimitReached(status),
    },
    canUpdate: ["owner", "admin"].includes(membership.role),
  };
}

export type GetUsageLimitsOutput = Awaited<ReturnType<typeof getUsageLimits>>;
