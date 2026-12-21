import { DEFAULT_USD_TO_MYR } from "@/app/_domains/voice/_helpers/usage-settings-defaults";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetUsageSettingsInput } from "./get-usage-settings.schema";

export async function getUsageSettings(
  { organizationId, userId }: GetUsageSettingsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { role: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const [settings, firstUsage] = await Promise.all([
    db.usageSettings.findUnique({ where: { organizationId } }),
    db.voiceUsage.findFirst({
      where: { project: { organizationId } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
  ]);

  return {
    // Null while nobody set one: a billing month is then a calendar month.
    billingStartsAt: settings?.billingStartsAt ?? null,
    usdToMyr: settings?.usdToMyr ?? DEFAULT_USD_TO_MYR,
    firstUsageAt: firstUsage?.createdAt ?? null,
    canUpdate: ["owner", "admin"].includes(membership.role),
  };
}

export type GetUsageSettingsOutput = Awaited<
  ReturnType<typeof getUsageSettings>
>;
