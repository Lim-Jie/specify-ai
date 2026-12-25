import { FeedbackCommentBodySchema } from "@/app/_domains/feedback/_services/create-feedback-comment.schema";
import z from "zod";

export const AddFeedbackCommentSchema = z.object({
  feedbackId: z.string(),
  body: FeedbackCommentBodySchema,
});

export type AddFeedbackCommentInput = z.infer<typeof AddFeedbackCommentSchema>;
export type AddFeedbackCommentValues = z.input<typeof AddFeedbackCommentSchema>;
