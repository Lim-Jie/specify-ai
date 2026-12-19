import { NotFoundError } from "@/server/errors/domain-errors";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVoiceCaller } from "../../../_services/get-voice-caller";
import { stopVoiceConversation } from "../../../_services/stop-voice-conversation";

// POST /api/v1/voice/sessions/[id]/end: the Reviewer closed the conversation
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { caller, refusal } = await getVoiceCaller(req.headers, "voice");
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status },
    );
  }

  const { id } = await params;
  try {
    await stopVoiceConversation({
      conversationId: id,
      projectId: caller.project.id,
      reviewerId: caller.reviewer.id,
    });
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
