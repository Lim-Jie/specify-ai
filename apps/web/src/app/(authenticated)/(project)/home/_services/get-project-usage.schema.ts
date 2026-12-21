import { UsageMonthSchema } from "@/app/_domains/voice/_services/usage-month.schema";
import z from "zod";

export const GetProjectUsageSchema = z.intersection(
  z.object({ projectId: z.string() }),
  UsageMonthSchema,
);

export type GetProjectUsageInput = z.infer<typeof GetProjectUsageSchema>;
