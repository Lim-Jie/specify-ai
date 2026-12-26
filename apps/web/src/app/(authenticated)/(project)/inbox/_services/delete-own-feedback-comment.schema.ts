import z from "zod";

export const DeleteOwnFeedbackCommentSchema = z.object({
  feedbackId: z.string(),
  commentId: z.string(),
});

export type DeleteOwnFeedbackCommentInput = z.infer<
  typeof DeleteOwnFeedbackCommentSchema
>;
