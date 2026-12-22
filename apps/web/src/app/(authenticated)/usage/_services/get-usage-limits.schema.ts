import z from "zod";

export const GetUsageLimitsSchema = z.object({
  organizationId: z.string(),
});

export type GetUsageLimitsInput = z.infer<typeof GetUsageLimitsSchema>;
