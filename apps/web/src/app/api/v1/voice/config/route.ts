import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { isVoiceEnabled } from "@/app/_domains/voice";
import { getLivekitConfig } from "@/server/livekit/livekit-config";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import type { VoiceConfig } from "@workspace/voice-protocol";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// GET /api/v1/voice/config: whether the widget draws the AI button
export async function GET(req: NextRequest) {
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

  const { allowed } = await checkRateLimit(project.id, "read");
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again later." },
      { status: 429 },
    );
  }

  return NextResponse.json({
    enabled:
      isVoiceEnabled(project.widgetConfig) &&
      getLivekitConfig() !== null &&
      Boolean(process.env.VOICE_SERVICE_SECRET),
    reviewerName: reviewer.name,
  } satisfies VoiceConfig);
}
