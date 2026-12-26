import { isVoiceEnabled } from "@/app/_domains/voice";
import { getVoiceModels } from "@/app/_domains/voice/_services/get-voice-models";
import { isVoiceConfigured } from "@/server/livekit/livekit-config";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVoiceCaller } from "../_services/get-voice-caller";

// GET /api/v1/voice/models: what the Reviewer can choose from
export async function GET(req: NextRequest) {
  const { caller, refusal } = await getVoiceCaller(req.headers, "read");
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status },
    );
  }
  const { organizationId, widgetConfig } = caller.project;

  if (!isVoiceEnabled(widgetConfig) || !isVoiceConfigured()) {
    return NextResponse.json(
      { error: "The voice assistant is turned off for this project." },
      { status: 403 },
    );
  }

  return NextResponse.json(await getVoiceModels({ organizationId }));
}
