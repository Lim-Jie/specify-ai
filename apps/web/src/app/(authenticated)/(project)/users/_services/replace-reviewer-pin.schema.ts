import z from "zod";

export const ReplaceReviewerPinSchema = z.object({
  reviewerId: z.string(),
});

export type ReplaceReviewerPinInput = z.infer<typeof ReplaceReviewerPinSchema>;
