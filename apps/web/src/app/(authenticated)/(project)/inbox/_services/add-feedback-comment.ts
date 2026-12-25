import { createFeedbackComment } from "@/app/_domains/feedback/_services/create-feedback-comment";
import { prisma } from "@workspace/db";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { AddFeedbackCommentInput } from "./add-feedback-comment.schema";

/** A Member's comment on a Feedback of their Organization. */
export async function addFeedbackComment(
  { feedbackId, body, userId }: AddFeedbackCommentInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);
  return createFeedbackComment(
    { feedbackId, body, author: { kind: "member", userId } },
    db,
  );
}
