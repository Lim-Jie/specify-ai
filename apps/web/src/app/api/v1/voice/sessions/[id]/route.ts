import { NotFoundError } from "@/server/errors/domain-errors";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { listPastMessages } from "../../_services/list-past-messages";
import { getVoiceCaller } from "../../_services/get-voice-caller";

// GET /api/v1/voice/sessions/[id]: what was said in an earlier conversation
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { caller, refusal } = await getVoiceCaller(req.headers, "read");
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status },
    );
  }

  const { id } = await params;
  try {
    return NextResponse.json(
      await listPastMessages({
        conversationId: id,
        projectId: caller.project.id,
        reviewerId: caller.reviewer.id,
      }),
    );
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
}
