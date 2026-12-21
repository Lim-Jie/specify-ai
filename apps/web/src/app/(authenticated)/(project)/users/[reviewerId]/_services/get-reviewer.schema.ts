import z from "zod";

export const GetReviewerSchema = z.object({
  reviewerId: z.string(),
});

export type GetReviewerInput = z.infer<typeof GetReviewerSchema>;
