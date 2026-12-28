import z from "zod";

export const ListFeedbackSchema = z.object({
  projectId: z.string(),
  /** Narrows the list to one Feedback, for a page that opens it alone. */
  feedbackId: z.string().optional(),
});

export type ListFeedbackInput = z.infer<typeof ListFeedbackSchema>;
