import { isVoiceEnabled } from "@/app/_domains/voice";
import { getVoiceAllowance } from "@/app/_domains/voice/_services/get-voice-allowance";
import { NotFoundError } from "@/server/errors/domain-errors";
import {
  getLivekitConfig,
  type LivekitConfig,
} from "@/server/livekit/livekit-config";
import { prisma } from "@workspace/db";
import {
  CONVERSATION_RESUME_WINDOW_MS,
  type StartedSession,
  type StartSession,
} from "@workspace/voice-protocol";
import { getVoiceRoom } from "./get-voice-room";
import { requestVoiceAgent } from "./request-voice-agent";
import { signVoiceAccessToken } from "./sign-voice-access-token";

// LiveKit is asked up to four times under the lock, five seconds each at most.
const LOCK_OPTIONS = { maxWait: 10_000, timeout: 25_000 };

type OpenVoiceSessionInput = StartSession & {
  projectId: string;
  widgetConfig: { enabled: boolean; voiceEnabled: boolean } | null;
  reviewerId: string;
  reviewerName: string;
};

type OpenVoiceSessionResult =
  | { session: StartedSession; refusal: null }
  | {
      session: null;
      refusal: {
        error: string;
        code:
          | "VOICE_DISABLED"
          | "VOICE_NOT_CONFIGURED"
          | "DAILY_LIMIT_REACHED"
          | "SUBSCRIPTION_LIMIT_REACHED";
      };
    };

/**
 * Opens or continues a Reviewer's conversation and gives the browser its key to
 * the LiveKit room. The caller has already resolved the Project, matched the
 * origin and checked the Reviewer token.
 */
export async function openVoiceSession(
  {
    projectId,
    widgetConfig,
    reviewerId,
    reviewerName,
    conversationId,
    fresh,
    pageUrl,
  }: OpenVoiceSessionInput,
  db: typeof prisma = prisma,
): Promise<OpenVoiceSessionResult> {
  if (!isVoiceEnabled(widgetConfig)) {
    return {
      session: null,
      refusal: {
        error: "The voice assistant is turned off for this project.",
        code: "VOICE_DISABLED",
      },
    };
  }

  const livekit = getLivekitConfig();
  if (!livekit || !process.env.VOICE_SERVICE_SECRET) {
    return {
      session: null,
      refusal: {
        error: "The voice assistant is not set up on this server.",
        code: "VOICE_NOT_CONFIGURED",
      },
    };
  }

  const allowance = await getVoiceAllowance(db);
  if (!allowance.allowed) {
    return {
      session: null,
      refusal: { error: allowance.reason, code: allowance.code },
    };
  }

  const scope = { projectId, reviewerId };
  const continued = await continueConversation(
    { ...scope, conversationId, fresh, livekit },
    db,
  );
  const { id } =
    continued ??
    (await db.voiceConversation.create({
      data: { ...scope, startPageUrl: pageUrl },
      select: { id: true },
    }));

  return {
    session: {
      conversationId: id,
      isNew: continued === null,
      serverUrl: livekit.publicUrl,
      token: await signVoiceAccessToken({
        conversationId: id,
        reviewerName,
        livekit,
      }),
    },
    refusal: null,
  };
}

type ContinueConversationInput = {
  projectId: string;
  reviewerId: string;
  conversationId?: string;
  fresh?: boolean;
  livekit: LivekitConfig;
};

/** The conversation to go on with, its agent called back, or null for a new one. */
async function continueConversation(
  {
    projectId,
    reviewerId,
    conversationId,
    fresh,
    livekit,
  }: ContinueConversationInput,
  db: typeof prisma,
) {
  if (!conversationId && fresh) return null;

  const conversation = await db.voiceConversation.findFirst({
    where: {
      projectId,
      reviewerId,
      ...(conversationId
        ? { id: conversationId }
        : {
            lastActivityAt: {
              gte: new Date(Date.now() - CONVERSATION_RESUME_WINDOW_MS),
            },
          }),
    },
    orderBy: { lastActivityAt: "desc" },
    select: { id: true },
  });
  if (!conversation) {
    if (conversationId) throw new NotFoundError("Conversation not found.");
    return null;
  }

  const joined = await db.$transaction(async (tx) => {
    // One request at a time per conversation: two page loads at once would
    // both find the agent missing, and each would call one.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${conversation.id}))`;
    const room = await getVoiceRoom({
      conversationId: conversation.id,
      livekit,
    });
    // Several people can hold one Reviewer link. Joining under the same
    // identity would throw out whoever is talking, so a newcomer gets their
    // own room.
    if (!conversationId && room?.hasUser) return false;
    if (room && !room.hasAgent) {
      await requestVoiceAgent({ conversationId: conversation.id, livekit });
    }
    return true;
  }, LOCK_OPTIONS);
  if (!joined) return null;

  await db.voiceConversation.update({
    where: { id: conversation.id },
    data: {
      status: "active",
      endedAt: null,
      endedReason: null,
      lastActivityAt: new Date(),
    },
  });
  return conversation;
}
