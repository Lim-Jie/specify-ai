import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { ReportModelsSchema } from "@workspace/voice-protocol";
import { z } from "zod";
import { refuseVoiceService } from "../_helpers/refuse-voice-service";
import { updateAgentModels } from "../_services/update-agent-models";

// PUT /api/internal/voice/models: what the agent's own sign-ins offer
export async function PUT(req: Request) {
  const refusal = refuseVoiceService(
    req.headers,
    process.env.VOICE_SERVICE_SECRET,
  );
  if (refusal) return refusal;

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return requestTooLargeResponse();

  const parsed = ReportModelsSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  await updateAgentModels(parsed.data);
  return new Response(null, { status: 204 });
}
