import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import { findSharedVideo } from "../_services/find-shared-video";
import { findVideoFeedback } from "../_services/find-video-feedback";
import { findVideoReviewer } from "../_services/find-video-reviewer";
import {
  reviewAnnotationsClosed,
  reviewError,
  reviewLinkNotFound,
  reviewRateLimitResponse,
  reviewReviewerRequired,
} from "./review-error";

/**
 * The checks a comment write shares, in order: link, open annotations,
 * Reviewer, the per-Reviewer `comment` rate limit, then the Feedback on this
 * Video. Answers the refusal, or the Reviewer and the Feedback.
 */
export async function resolveCommentWriter({
  secret,
  feedbackId,
  reviewerToken,
}: {
  secret: string;
  feedbackId: string;
  /** The `x-reviewer-token` header. */
  reviewerToken: string | null;
}) {
  const video = await findSharedVideo(secret);
  if (!video) return { refusal: reviewLinkNotFound() } as const;

  if (!video.annotationsOpen) {
    return { refusal: reviewAnnotationsClosed() } as const;
  }

  const reviewer = await findVideoReviewer(reviewerToken, video.id);
  if (!reviewer) return { refusal: reviewReviewerRequired() } as const;

  const rateLimit = await checkRateLimit(reviewer.id, "comment");
  if (!rateLimit.allowed) {
    return { refusal: reviewRateLimitResponse(rateLimit) } as const;
  }

  const feedback = await findVideoFeedback({ feedbackId, videoId: video.id });
  if (!feedback) {
    return {
      refusal: reviewError(
        "This Feedback was not found.",
        "feedback_not_found",
        404,
      ),
    } as const;
  }

  return { refusal: null, reviewer, feedback } as const;
}
