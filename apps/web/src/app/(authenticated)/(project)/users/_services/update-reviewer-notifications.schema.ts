import z from "zod";

export const UpdateReviewerNotificationsSchema = z.object({
  reviewerId: z.string(),
  // An empty field clears the address.
  email: z.union([
    z.literal(""),
    z
      .email("Enter a valid email address.")
      .max(254, "Enter a shorter address."),
  ]),
  isDeveloper: z.boolean(),
  // Sends the confirmation again to an address that is not confirmed yet.
  resendConfirmation: z.boolean().default(false),
});

export type UpdateReviewerNotificationsInput = z.infer<
  typeof UpdateReviewerNotificationsSchema
>;
export type UpdateReviewerNotificationsValues = z.input<
  typeof UpdateReviewerNotificationsSchema
>;
