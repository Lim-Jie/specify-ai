import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateUsageLimitsInput } from "./update-usage-limits.schema";

export async function updateUsageLimits(
  {
    organizationId,
    costUsd,
    inputTokens,
    outputTokens,
    userId,
  }: UpdateUsageLimitsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError(
      "You do not have permission to change the usage limits.",
    );
  }

  const limits = {
    costLimitUsd: costUsd,
    inputTokenLimit: inputTokens,
    outputTokenLimit: outputTokens,
  };
  await db.usageSettings.upsert({
    where: { organizationId },
    create: { organizationId, ...limits },
    update: limits,
  });

  return { organizationId };
}
