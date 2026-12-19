import { isVoiceEnabled } from "@/app/_domains/voice";
import { getLivekitConfig } from "@/server/livekit/livekit-config";
import type { VoiceConfig } from "@workspace/voice-protocol";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVoiceCaller } from "../_services/get-voice-caller";

// GET /api/v1/voice/config: whether the widget draws the AI button
export async function GET(req: NextRequest) {
  const { caller, refusal } = await getVoiceCaller(req.headers, "read");
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status },
    );
  }

  return NextResponse.json({
    enabled:
      isVoiceEnabled(caller.project.widgetConfig) &&
      getLivekitConfig() !== null &&
      Boolean(process.env.VOICE_SERVICE_SECRET),
    reviewerName: caller.reviewer.name,
  } satisfies VoiceConfig);
}
