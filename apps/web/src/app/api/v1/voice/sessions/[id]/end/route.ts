import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { NotFoundError } from "@/server/errors/domain-errors";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { stopVoiceConversation } from "../../../_services/stop-voice-conversation";

// POST /api/v1/voice/sessions/[id]/end: the Reviewer closed the conversation
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;
  try {
    await stopVoiceConversation({
      conversationId: id,
      projectId: project.id,
      reviewerId: reviewer.id,
    });
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
