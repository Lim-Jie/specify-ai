import { deleteFeedbackComment } from "@/app/_domains/feedback/_services/delete-feedback-comment";
import { prisma } from "@workspace/db";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { DeleteOwnFeedbackCommentInput } from "./delete-own-feedback-comment.schema";

/**
 * Deletes a comment the Member wrote. A Member who has left the Organization
 * can no longer reach the Feedback, so cannot delete it either.
 */
export async function deleteOwnFeedbackComment(
  {
    feedbackId,
    commentId,
    userId,
  }: DeleteOwnFeedbackCommentInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);
  return deleteFeedbackComment(
    { feedbackId, commentId, author: { kind: "member", userId } },
    db,
  );
}
