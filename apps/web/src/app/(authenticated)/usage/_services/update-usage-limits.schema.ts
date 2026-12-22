import z from "zod";

const tokenLimit = z
  .number({ error: "Enter a number." })
  .int({ error: "Enter a whole number of tokens." })
  .positive({ error: "Enter a number above zero, or leave it empty." })
  .max(Number.MAX_SAFE_INTEGER, { error: "Enter a smaller number." })
  .nullable();

/** Each limit is null to remove it. */
export const UpdateUsageLimitsSchema = z.object({
  organizationId: z.string(),
  costUsd: z
    .number({ error: "Enter an amount." })
    .positive({ error: "Enter an amount above zero, or leave it empty." })
    .nullable(),
  inputTokens: tokenLimit,
  outputTokens: tokenLimit,
});

export type UpdateUsageLimitsInput = z.infer<typeof UpdateUsageLimitsSchema>;
