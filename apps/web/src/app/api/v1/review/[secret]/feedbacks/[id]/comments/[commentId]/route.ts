/** The review API's deletion of a comment the Reviewer of the browser wrote. */

import { deleteFeedbackComment } from "@/app/_domains/feedback/_services/delete-feedback-comment";
import { NotFoundError } from "@/server/errors/domain-errors";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { resolveCommentWriter } from "../../../../../_helpers/resolve-comment-writer";
import { reviewError } from "../../../../../_helpers/review-error";

type RouteParams = {
  params: Promise<{ secret: string; id: string; commentId: string }>;
};

// DELETE /api/v1/review/:secret/feedbacks/:id/comments/:commentId
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const { secret, id, commentId } = await params;

  const writer = await resolveCommentWriter({
    secret,
    feedbackId: id,
    reviewerToken: req.headers.get("x-reviewer-token"),
  });
  if (writer.refusal) return writer.refusal;

  try {
    await deleteFeedbackComment({
      feedbackId: writer.feedback.id,
      commentId,
      author: { kind: "reviewer", reviewerId: writer.reviewer.id },
    });
  } catch (error) {
    // Someone else's comment reads as missing, so authorship is not disclosed.
    if (error instanceof NotFoundError) {
      return reviewError(
        "This comment was not found.",
        "comment_not_found",
        404,
      );
    }
    throw error;
  }

  return new NextResponse(null, { status: 204 });
}
