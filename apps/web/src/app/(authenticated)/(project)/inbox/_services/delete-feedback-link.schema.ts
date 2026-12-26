import z from "zod";

export const DeleteFeedbackLinkSchema = z.object({
  feedbackId: z.string(),
  linkId: z.string(),
});

export type DeleteFeedbackLinkInput = z.infer<typeof DeleteFeedbackLinkSchema>;
