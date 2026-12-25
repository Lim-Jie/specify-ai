import z from "zod";

// `FEEDBACK_COMMENT_MAX_LENGTH` in `_helpers/feedback-comment-limits`, which a
// schema may not import; the schema's test holds the two equal.
const MAX_LENGTH = 2000;

/** The text of a comment, trimmed, as every surface accepts it. */
export const FeedbackCommentBodySchema = z
  .string()
  .trim()
  .min(1, "Write a comment first.")
  .max(MAX_LENGTH, `Keep the comment under ${MAX_LENGTH} characters.`);

export const CreateFeedbackCommentBodySchema = z.object({
  body: FeedbackCommentBodySchema,
});

export type CreateFeedbackCommentBodyInput = z.infer<
  typeof CreateFeedbackCommentBodySchema
>;
