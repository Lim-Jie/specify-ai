import { NotFoundError } from "@/server/errors/domain-errors";
import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { RecordUsageSchema } from "@workspace/voice-protocol";
import { z } from "zod";
import { refuseVoiceService } from "../../../_helpers/refuse-voice-service";
import { createVoiceUsage } from "../../../_services/create-voice-usage";

// POST /api/internal/voice/conversations/[id]/usage, once per turn
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const refusal = refuseVoiceService(
    req.headers,
    process.env.VOICE_SERVICE_SECRET,
  );
  if (refusal) return refusal;

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return requestTooLargeResponse();

  const parsed = RecordUsageSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  const { id } = await params;
  try {
    return Response.json(
      await createVoiceUsage({ conversationId: id, ...parsed.data }),
    );
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return Response.json({ error: error.message }, { status: 404 });
  }
}
