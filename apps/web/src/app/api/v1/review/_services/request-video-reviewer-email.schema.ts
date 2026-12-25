import { z } from "zod";

export const RequestVideoReviewerEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(
      z
        .email("Enter a valid email address.")
        .max(254, "Enter a shorter email address."),
    ),
});

export type RequestVideoReviewerEmailInput = z.infer<
  typeof RequestVideoReviewerEmailSchema
>;
