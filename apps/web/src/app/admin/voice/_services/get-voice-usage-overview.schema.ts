import { z } from "zod";
import type { UsagePeriod } from "../_helpers/usage-periods";

export const GetVoiceUsageOverviewSchema = z.object({
  period: z.enum([
    "today",
    "7d",
    "30d",
  ] as const satisfies readonly UsagePeriod[]),
});

export type GetVoiceUsageOverviewInput = z.infer<
  typeof GetVoiceUsageOverviewSchema
>;
