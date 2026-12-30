import { NotFoundError } from "@/server/errors/domain-errors";
import { refuseVoiceService } from "../../../_helpers/refuse-voice-service";
import { getConversationSignIn } from "../../../_services/get-conversation-sign-in";

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/internal/voice/conversations/[id]/sign-in: a token that lasts longer
export async function GET(req: Request, { params }: RouteContext) {
  const refusal = refuseVoiceService(
    req.headers,
    process.env.VOICE_SERVICE_SECRET,
  );
  if (refusal) return refusal;

  const { id } = await params;
  try {
    const signIn = await getConversationSignIn({ conversationId: id });
    return Response.json(signIn, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return Response.json({ error: error.message }, { status: 404 });
  }
}
