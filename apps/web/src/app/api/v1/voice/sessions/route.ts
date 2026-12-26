import { NotFoundError } from "@/server/errors/domain-errors";
import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { StartSessionSchema } from "@workspace/voice-protocol";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { listPastConversations } from "../_services/list-past-conversations";
import { openVoiceSession } from "../_services/open-voice-session";
import { getVoiceCaller } from "../_services/get-voice-caller";

const REFUSAL_STATUS = {
  VOICE_DISABLED: 403,
  VOICE_NOT_CONFIGURED: 503,
  DAILY_LIMIT_REACHED: 429,
  MONTHLY_LIMIT_REACHED: 429,
  SUBSCRIPTION_LIMIT_REACHED: 429,
};

// GET /api/v1/voice/sessions: the conversations the Reviewer can go on with
export async function GET(req: NextRequest) {
  const { caller, refusal } = await getVoiceCaller(req.headers, "read");
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status },
    );
  }

  return NextResponse.json(
    await listPastConversations({
      projectId: caller.project.id,
      reviewerId: caller.reviewer.id,
    }),
  );
}

// POST /api/v1/voice/sessions: open or continue a conversation
export async function POST(req: NextRequest) {
  const { caller, refusal } = await getVoiceCaller(req.headers, "voice");
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status },
    );
  }
  const { project, reviewer } = caller;

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return requestTooLargeResponse();

  const parsed = StartSessionSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  try {
    const opened = await openVoiceSession({
      projectId: project.id,
      organizationId: project.organizationId,
      widgetConfig: project.widgetConfig,
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      conversationId: parsed.data.conversationId,
      pageUrl: parsed.data.pageUrl,
      model: parsed.data.model,
    });
    if (opened.refusal) {
      return NextResponse.json(opened.refusal, {
        status: REFUSAL_STATUS[opened.refusal.code],
      });
    }
    return NextResponse.json(opened.session, { status: 201 });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("[voice] could not open a session:", error);
    return NextResponse.json(
      { error: "The voice assistant is unavailable. Try again later." },
      { status: 503 },
    );
  }
}
