import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { CommentAuthor } from "../_types/feedback-timeline";

type DeleteFeedbackCommentInput = {
  feedbackId: string;
  commentId: string;
  author: CommentAuthor;
};

/**
 * Deletes a comment its author wrote: the text goes, the row stays with
 * `deletedAt`, so the timeline still shows a comment was there. Anybody
 * else's comment, or one already deleted, reads as not found.
 */
export async function deleteFeedbackComment(
  { feedbackId, commentId, author }: DeleteFeedbackCommentInput,
  db: typeof prisma = prisma,
) {
  const { count } = await db.feedbackComment.updateMany({
    where: {
      id: commentId,
      feedbackId,
      deletedAt: null,
      ...(author.kind === "member"
        ? { authorKind: "member", authorUserId: author.userId }
        : { authorKind: "reviewer", authorReviewerId: author.reviewerId }),
    },
    data: { body: "", deletedAt: new Date() },
  });

  if (count === 0) {
    throw new NotFoundError("Comment not found.");
  }

  return { id: commentId };
}
