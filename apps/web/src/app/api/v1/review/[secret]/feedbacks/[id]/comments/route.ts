/** The review API's comment on one Feedback, by the Reviewer of the browser. */

import { createFeedbackComment } from "@/app/_domains/feedback/_services/create-feedback-comment";
import { CreateFeedbackCommentBodySchema } from "@/app/_domains/feedback/_services/create-feedback-comment.schema";
import { readJsonWithin } from "@/server/http/read-body-within";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { resolveCommentWriter } from "../../../../_helpers/resolve-comment-writer";
import {
  reviewInvalidRequest,
  reviewRequestTooLarge,
} from "../../../../_helpers/review-error";

type RouteParams = { params: Promise<{ secret: string; id: string }> };

// POST /api/v1/review/:secret/feedbacks/:id/comments
export async function POST(req: NextRequest, { params }: RouteParams) {
  const { secret, id } = await params;

  const writer = await resolveCommentWriter({
    secret,
    feedbackId: id,
    reviewerToken: req.headers.get("x-reviewer-token"),
  });
  if (writer.refusal) return writer.refusal;

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return reviewRequestTooLarge();

  const parsed = CreateFeedbackCommentBodySchema.safeParse(body.value);
  if (!parsed.success) return reviewInvalidRequest(parsed.error);

  const comment = await createFeedbackComment({
    feedbackId: writer.feedback.id,
    author: { kind: "reviewer", reviewerId: writer.reviewer.id },
    body: parsed.data.body,
  });

  return NextResponse.json(comment, { status: 201 });
}
