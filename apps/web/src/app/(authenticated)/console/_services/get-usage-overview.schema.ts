import { UsageMonthSchema } from "@/app/_domains/voice/_services/usage-month.schema";
import z from "zod";

export const GetUsageOverviewSchema = z.intersection(
  z.object({ organizationId: z.string() }),
  UsageMonthSchema,
);

export type GetUsageOverviewInput = z.infer<typeof GetUsageOverviewSchema>;
