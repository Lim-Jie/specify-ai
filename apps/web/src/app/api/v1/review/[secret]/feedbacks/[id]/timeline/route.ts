/**
 * The review API's timeline of one Feedback: anyone with the Share link reads
 * it, as they read the Feedback. The Reviewer token, when sent, only marks the
 * caller's own comments as deletable.
 */

import { readClientIp } from "@/app/_domains/status-email/_helpers/read-client-ip";
import { listFeedbackTimeline } from "@/app/_domains/feedback/_services/list-feedback-timeline";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  reviewError,
  reviewLinkNotFound,
  reviewRateLimitResponse,
} from "../../../../_helpers/review-error";
import { findSharedVideo } from "../../../../_services/find-shared-video";
import { findVideoFeedback } from "../../../../_services/find-video-feedback";
import { findVideoReviewer } from "../../../../_services/find-video-reviewer";

type RouteParams = { params: Promise<{ secret: string; id: string }> };

// GET /api/v1/review/:secret/feedbacks/:id/timeline
export async function GET(req: NextRequest, { params }: RouteParams) {
  const { secret, id } = await params;

  const video = await findSharedVideo(secret);
  if (!video) return reviewLinkNotFound();

  // Per viewer, so one holder of the link cannot use up everyone's reads.
  const rateLimit = await checkRateLimit(
    `${video.id}:${readClientIp(req.headers) ?? "unknown"}`,
    "read",
  );
  if (!rateLimit.allowed) return reviewRateLimitResponse(rateLimit);

  const feedback = await findVideoFeedback({
    feedbackId: id,
    videoId: video.id,
  });
  if (!feedback) {
    return reviewError(
      "This Feedback was not found.",
      "feedback_not_found",
      404,
    );
  }

  const reviewer = await findVideoReviewer(
    req.headers.get("x-reviewer-token"),
    video.id,
  );
  const timeline = await listFeedbackTimeline({
    feedbackId: feedback.id,
    viewer: { kind: "reviewer", reviewerId: reviewer?.id ?? null },
  });

  return NextResponse.json(timeline);
}
