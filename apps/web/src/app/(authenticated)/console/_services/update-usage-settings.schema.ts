import z from "zod";

export const UpdateUsageSettingsSchema = z.object({
  organizationId: z.string(),
  billingStartsAt: z.date({ error: "Enter a date and a time." }),
  usdToMyr: z
    .number({ error: "Enter a rate." })
    .positive("The rate must be above zero.")
    .max(100, "The rate must be 100 or less."),
});

export type UpdateUsageSettingsInput = z.infer<
  typeof UpdateUsageSettingsSchema
>;
