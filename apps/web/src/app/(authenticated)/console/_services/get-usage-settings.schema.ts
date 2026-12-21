import z from "zod";

export const GetUsageSettingsSchema = z.object({
  organizationId: z.string(),
});

export type GetUsageSettingsInput = z.infer<typeof GetUsageSettingsSchema>;
