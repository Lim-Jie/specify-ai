import { prisma } from "@workspace/db";
import { DEFAULT_USD_TO_MYR } from "../_helpers/usage-settings-defaults";

/** The rate an Organization's costs are shown at. */
export async function getUsdToMyr(
  organizationId: string,
  db: typeof prisma = prisma,
): Promise<number> {
  const settings = await db.usageSettings.findUnique({
    where: { organizationId },
    select: { usdToMyr: true },
  });
  return settings?.usdToMyr ?? DEFAULT_USD_TO_MYR;
}

export type GetUsdToMyrOutput = Awaited<ReturnType<typeof getUsdToMyr>>;
