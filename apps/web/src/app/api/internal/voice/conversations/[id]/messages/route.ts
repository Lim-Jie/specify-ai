import { NotFoundError } from "@/server/errors/domain-errors";
import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { LogMessagesSchema } from "@workspace/voice-protocol";
import { z } from "zod";
import { refuseVoiceService } from "../../../_helpers/refuse-voice-service";
import { createVoiceMessages } from "../../../_services/create-voice-messages";

// What was said has no length limit of its own, and a request may carry several
// messages.
const MESSAGES_MAX_BYTES = 1024 * 1024;

// POST /api/internal/voice/conversations/[id]/messages
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const refusal = refuseVoiceService(
    req.headers,
    process.env.VOICE_SERVICE_SECRET,
  );
  if (refusal) return refusal;

  const body = await readJsonWithin(req, MESSAGES_MAX_BYTES);
  if (body.failure === "too-large") return requestTooLargeResponse();

  const parsed = LogMessagesSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  const { id } = await params;
  try {
    await createVoiceMessages({
      conversationId: id,
      messages: parsed.data.messages,
    });
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return Response.json({ error: error.message }, { status: 404 });
  }
  return new Response(null, { status: 204 });
}
