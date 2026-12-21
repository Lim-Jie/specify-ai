import z from "zod";

export const GetReviewerUsageSchema = z.object({
  reviewerId: z.string(),
  /** Null for everything they ever used. */
  period: z.object({ from: z.date(), to: z.date() }).nullable(),
});

export type GetReviewerUsageInput = z.infer<typeof GetReviewerUsageSchema>;
