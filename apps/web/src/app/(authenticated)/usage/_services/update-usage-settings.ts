import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateUsageSettingsInput } from "./update-usage-settings.schema";

export async function updateUsageSettings(
  {
    organizationId,
    billingStartsAt,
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
      "Only owners and admins can change the billing cycle.",
    );
  }

  await db.usageSettings.upsert({
    where: { organizationId },
    create: { organizationId, billingStartsAt },
    update: { billingStartsAt },
  });

  return { organizationId };
}
