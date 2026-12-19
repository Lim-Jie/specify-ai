import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { NotFoundError } from "@/server/errors/domain-errors";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import { StartSessionSchema } from "@workspace/voice-protocol";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { openVoiceSession } from "../_services/open-voice-session";

const REFUSAL_STATUS = {
  VOICE_DISABLED: 403,
  VOICE_NOT_CONFIGURED: 503,
  DAILY_LIMIT_REACHED: 429,
  SUBSCRIPTION_LIMIT_REACHED: 429,
};

// POST /api/v1/voice/sessions: open or continue a conversation
export async function POST(req: NextRequest) {
  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAllowedOrigin(req.headers, project.domain)) {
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

  const { allowed } = await checkRateLimit(project.id, "voice");
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again later." },
      { status: 429 },
    );
  }

  const parsed = StartSessionSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  try {
    const { session, refusal } = await openVoiceSession({
      projectId: project.id,
      widgetConfig: project.widgetConfig,
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      conversationId: parsed.data.conversationId,
      fresh: parsed.data.fresh,
      pageUrl: parsed.data.pageUrl,
    });
    if (refusal) {
      return NextResponse.json(refusal, {
        status: REFUSAL_STATUS[refusal.code],
      });
    }
    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("[voice] could not open a session:", error);
    return NextResponse.json(
      { error: "The voice assistant is unavailable. Try again later." },
      { status: 503 },
    );
  }
}
