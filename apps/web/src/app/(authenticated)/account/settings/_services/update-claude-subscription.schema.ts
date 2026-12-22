import z from "zod";

export const UpdateClaudeSubscriptionSchema = z.object({
  organizationId: z.string(),
  /** False removes the subscription from the Organization, true restores it. */
  isEnabled: z.boolean(),
});

export type UpdateClaudeSubscriptionInput = z.infer<
  typeof UpdateClaudeSubscriptionSchema
>;
