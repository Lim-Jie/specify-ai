import z from "zod";

export const UpdateUsageSettingsSchema = z.object({
  organizationId: z.string(),
  billingStartsAt: z.date({ error: "Enter a date and a time." }),
});

export type UpdateUsageSettingsInput = z.infer<
  typeof UpdateUsageSettingsSchema
>;
