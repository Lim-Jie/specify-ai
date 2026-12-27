import { NotFoundError } from "@/server/errors/domain-errors";
import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { UpdateConversationSchema } from "@workspace/voice-protocol";
import { z } from "zod";
import { refuseVoiceService } from "../../_helpers/refuse-voice-service";
import { getVoiceConversationBootstrap } from "../../_services/get-voice-conversation-bootstrap";
import { updateVoiceConversation } from "../../_services/update-voice-conversation";

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/internal/voice/conversations/[id]: what the agent starts from
export async function GET(req: Request, { params }: RouteContext) {
  const refusal = refuseVoiceService(
    req.headers,
    process.env.VOICE_SERVICE_SECRET,
  );
  if (refusal) return refusal;

  const { id } = await params;
  try {
    const bootstrap = await getVoiceConversationBootstrap({
      conversationId: id,
    });
    return Response.json(bootstrap, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return Response.json({ error: error.message }, { status: 404 });
  }
}

// PATCH /api/internal/voice/conversations/[id]
export async function PATCH(req: Request, { params }: RouteContext) {
  const refusal = refuseVoiceService(
    req.headers,
    process.env.VOICE_SERVICE_SECRET,
  );
  if (refusal) return refusal;

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return requestTooLargeResponse();

  const parsed = UpdateConversationSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  const { id } = await params;
  try {
    await updateVoiceConversation({
      conversationId: id,
      claudeSessionId: parsed.data.claudeSessionId,
      ended: parsed.data.ended,
    });
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return Response.json({ error: error.message }, { status: 404 });
  }
  return new Response(null, { status: 204 });
}
