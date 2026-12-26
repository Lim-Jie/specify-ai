/**
 * The review API's status email address: the Reviewer of the browser holding
 * the secret in `x-reviewer-token` asks for an email when the status of their
 * comments changes. The address receives a confirmation and nothing else until
 * it is confirmed.
 */

import { updateReviewerEmail } from "@/app/_domains/status-email/_services/update-reviewer-email";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import { readJsonWithin } from "@/server/http/read-body-within";
import { readClientIp } from "@/server/http/read-client-ip";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  reviewError,
  reviewInvalidRequest,
  reviewLinkNotFound,
  reviewRateLimitResponse,
  reviewRequestTooLarge,
  reviewReviewerRequired,
} from "../../../_helpers/review-error";
import { findSharedVideo } from "../../../_services/find-shared-video";
import { findVideoReviewer } from "../../../_services/find-video-reviewer";
import { RequestVideoReviewerEmailSchema } from "../../../_services/request-video-reviewer-email.schema";

type RouteParams = { params: Promise<{ secret: string }> };

// POST /api/v1/review/:secret/reviewers/email — ask for status emails
export async function POST(req: NextRequest, { params }: RouteParams) {
  const { secret } = await params;

  const video = await findSharedVideo(secret);
  if (!video) return reviewLinkNotFound();

  const rateLimit = await checkRateLimit(video.id, "submit");
  if (!rateLimit.allowed) return reviewRateLimitResponse(rateLimit);

  const reviewer = await findVideoReviewer(
    req.headers.get("x-reviewer-token"),
    video.id,
  );
  if (!reviewer) return reviewReviewerRequired();

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return reviewRequestTooLarge();

  const parsed = RequestVideoReviewerEmailSchema.safeParse(body.value);
  if (!parsed.success) return reviewInvalidRequest(parsed.error);

  try {
    const { emailState } = await updateReviewerEmail({
      reviewerId: reviewer.id,
      email: parsed.data.email,
      ip: readClientIp(req.headers),
    });
    // The address is not echoed back: the browser already has it.
    return NextResponse.json({ emailState });
  } catch (error) {
    if (error instanceof PreconditionFailedError) {
      return reviewError(error.message, "too_many_confirmations", 429);
    }
    throw error;
  }
}
