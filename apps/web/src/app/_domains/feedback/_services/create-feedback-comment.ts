import { prisma } from "@workspace/db";
import { withoutSecretsInWords } from "@workspace/widget-core";
import type { CommentAuthor } from "../_types/feedback-timeline";

type CreateFeedbackCommentInput = {
  feedbackId: string;
  author: CommentAuthor;
  /** Already parsed with `FeedbackCommentBodySchema`. */
  body: string;
};

/**
 * Writes a comment on a Feedback. The caller has already checked that the
 * author can see the Feedback, so this write applies no access rule of its own.
 * The secret of the Feedback's page is hidden where the comment repeats it.
 */
export async function createFeedbackComment(
  { feedbackId, author, body }: CreateFeedbackCommentInput,
  db: typeof prisma = prisma,
) {
  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    select: { pageUrl: true },
  });
  const comment = await db.feedbackComment.create({
    data: {
      feedbackId,
      body: withoutSecretsInWords(body, feedback?.pageUrl),
      authorKind: author.kind,
      authorUserId: author.kind === "member" ? author.userId : null,
      authorReviewerId: author.kind === "reviewer" ? author.reviewerId : null,
    },
    select: { id: true },
  });

  return { id: comment.id };
}
