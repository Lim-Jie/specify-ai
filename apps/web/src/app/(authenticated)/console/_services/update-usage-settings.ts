import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateUsageSettingsInput } from "./update-usage-settings.schema";

export async function updateUsageSettings(
  {
    organizationId,
    billingStartsAt,
    usdToMyr,
    userId,
  }: UpdateUsageSettingsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError(
      "You do not have permission to change the billing settings.",
    );
  }

  await db.usageSettings.upsert({
    where: { organizationId },
    create: { organizationId, billingStartsAt, usdToMyr },
    update: { billingStartsAt, usdToMyr },
  });

  return { organizationId };
}
