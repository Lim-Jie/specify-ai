/**
 * The widget API's comments on one Feedback: any active Reviewer of the
 * Project reads and writes them, as they read every Feedback of the Project.
 * Project resolution, the Allowed origins match, the Reviewer token and the
 * rate limits live here.
 */

import { createFeedbackComment } from "@/app/_domains/feedback/_services/create-feedback-comment";
import { CreateFeedbackCommentBodySchema } from "@/app/_domains/feedback/_services/create-feedback-comment.schema";
import { listFeedbackTimeline } from "@/app/_domains/feedback/_services/list-feedback-timeline";
import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { toWidgetComments } from "../../_helpers/to-widget-comments";
import { widgetErrorResponse } from "../../_helpers/widget-error-response";
import { getProjectFeedback } from "../../_services/get-project-feedback";

type RouteParams = { params: Promise<{ id: string }> };

/** The checks both verbs share, in order; answers the refusal or the Reviewer. */
async function authorize(req: NextRequest, action: "read" | "comment") {
  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    return {
      refusal: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as const;
  }

  if (!isAllowedOrigin(req.headers, project.siteUrl)) {
    return {
      refusal: NextResponse.json(
        { error: "Origin not allowed" },
        { status: 403 },
      ),
    } as const;
  }

  const reviewer = await findReviewerByToken(
    req.headers.get("x-reviewer-token"),
    project.id,
  );
  if (!reviewer) {
    return {
      refusal: NextResponse.json(
        { error: "Invalid reviewer token" },
        { status: 403 },
      ),
    } as const;
  }

  const { allowed } = await checkRateLimit(reviewer.id, action);
  if (!allowed) {
    return {
      refusal: NextResponse.json(
        { error: "Rate limit exceeded. Try again later." },
        { status: 429 },
      ),
    } as const;
  }

  return { refusal: null, project, reviewer } as const;
}

// GET /api/v1/feedback/:id/comments — the comments of a Feedback
export async function GET(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const auth = await authorize(req, "read");
  if (auth.refusal) return auth.refusal;

  try {
    const feedback = await getProjectFeedback({
      feedbackId: id,
      projectId: auth.project.id,
    });
    const { entries } = await listFeedbackTimeline({
      feedbackId: feedback.id,
      viewer: { kind: "reviewer", reviewerId: auth.reviewer.id },
    });
    return NextResponse.json({ comments: toWidgetComments(entries) });
  } catch (error) {
    const response = widgetErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}

// POST /api/v1/feedback/:id/comments — comment on a Feedback
export async function POST(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const auth = await authorize(req, "comment");
  if (auth.refusal) return auth.refusal;

  try {
    const feedback = await getProjectFeedback({
      feedbackId: id,
      projectId: auth.project.id,
    });

    const body = await readJsonWithin(req);
    if (body.failure === "too-large") return requestTooLargeResponse();

    const parsed = CreateFeedbackCommentBodySchema.safeParse(body.value);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: z.flattenError(parsed.error) },
        { status: 422 },
      );
    }

    const comment = await createFeedbackComment({
      feedbackId: feedback.id,
      author: { kind: "reviewer", reviewerId: auth.reviewer.id },
      body: parsed.data.body,
    });
    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    const response = widgetErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}
