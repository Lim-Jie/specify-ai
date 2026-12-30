import z from "zod";

export const CreateChatGptSignInSchema = z.object({
  organizationId: z.string(),
  /** The page of the dashboard to come back to. Never another site. */
  returnTo: z
    .string()
    .max(300)
    // Printable, and without the backslash that a browser reads as a slash.
    .regex(/^\/(?!\/)[\x21-\x5b\x5d-\x7e]*$/, "Pick a page of the dashboard."),
  /** Another account than the one that signed in before. */
  isNewAccount: z.boolean(),
});

export type CreateChatGptSignInInput = z.infer<
  typeof CreateChatGptSignInSchema
>;
