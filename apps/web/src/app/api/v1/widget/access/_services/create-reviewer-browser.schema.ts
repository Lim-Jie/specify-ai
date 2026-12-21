import { z } from "zod";

// Any text is a try: what is not a PIN is refused and counted like a wrong one.
export const CreateReviewerBrowserSchema = z.object({
  pin: z.string().max(100).trim().toUpperCase(),
});

export type CreateReviewerBrowserInput = z.infer<
  typeof CreateReviewerBrowserSchema
>;
