/** The widget API's deletion of a comment the Reviewer of the token wrote. */

import { deleteFeedbackComment } from "@/app/_domains/feedback/_services/delete-feedback-comment";
import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { widgetErrorResponse } from "../../../_helpers/widget-error-response";
import { getProjectFeedback } from "../../../_services/get-project-feedback";

type RouteParams = { params: Promise<{ id: string; commentId: string }> };

// DELETE /api/v1/feedback/:id/comments/:commentId — delete own comment
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const { id, commentId } = await params;

  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAllowedOrigin(req.headers, project.siteUrl)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  const reviewer = await findReviewerByToken(
    req.headers.get("x-reviewer-token"),
    project.id,
  );
  if (!reviewer) {
    return NextResponse.json(
      { error: "Invalid reviewer token" },
      { status: 403 },
    );
  }

  const { allowed } = await checkRateLimit(reviewer.id, "comment");
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again later." },
      { status: 429 },
    );
  }

  try {
    const feedback = await getProjectFeedback({
      feedbackId: id,
      projectId: project.id,
    });
    // Someone else's comment reads as not found, so authorship is not disclosed.
    await deleteFeedbackComment({
      feedbackId: feedback.id,
      commentId,
      author: { kind: "reviewer", reviewerId: reviewer.id },
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const response = widgetErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}
