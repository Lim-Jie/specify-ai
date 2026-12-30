import {
  decideAssistantModel,
  isVoiceEnabled,
  VOICE_SETTINGS_DEFAULTS,
  VOICE_SETTINGS_ID,
} from "@/app/_domains/voice";
import { getAiConnectionInUse } from "@/app/_domains/voice/_services/get-ai-connection-in-use";
import { getVoiceAllowance } from "@/app/_domains/voice/_services/get-voice-allowance";
import { getVoiceModels } from "@/app/_domains/voice/_services/get-voice-models";
import { NotFoundError } from "@/server/errors/domain-errors";
import {
  getLivekitConfig,
  type LivekitConfig,
} from "@/server/livekit/livekit-config";
import { prisma } from "@workspace/db";
import type { StartedSession, StartSession } from "@workspace/voice-protocol";
import { getVoiceRoom } from "./get-voice-room";
import { requestVoiceAgent } from "./request-voice-agent";
import { signVoiceAccessToken } from "./sign-voice-access-token";

// LiveKit is asked up to four times under the lock, five seconds each at most.
const LOCK_OPTIONS = { maxWait: 10_000, timeout: 25_000 };

type OpenVoiceSessionInput = StartSession & {
  projectId: string;
  organizationId: string;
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
          | "MONTHLY_LIMIT_REACHED"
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
    organizationId,
    widgetConfig,
    reviewerId,
    reviewerName,
    conversationId,
    pageUrl,
    model: chosenModel,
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

  const allowance = await getVoiceAllowance({ organizationId }, db);
  if (!allowance.allowed) {
    return {
      session: null,
      refusal: { error: allowance.reason, code: allowance.code },
    };
  }

  const scope = { projectId, reviewerId };
  const { id } = conversationId
    ? await continueConversation({ ...scope, conversationId, livekit }, db)
    : await db.voiceConversation.create({
        data: { ...scope, startPageUrl: pageUrl },
        select: { id: true },
      });

  const model = chosenModel
    ? await keepOffered({ organizationId, chosenModel }, db)
    : await getDefaultModel({ organizationId }, db);
  return {
    session: {
      conversationId: id,
      serverUrl: livekit.publicUrl,
      token: await signVoiceAccessToken({
        conversationId: id,
        reviewerName,
        model,
        livekit,
      }),
      model,
    },
    refusal: null,
  };
}

/**
 * A Reviewer's choice is paid for by the Organization, and is theirs only while
 * its provider offers it: the default takes its place otherwise.
 */
async function keepOffered(
  {
    organizationId,
    chosenModel,
  }: { organizationId: string; chosenModel: string },
  db: typeof prisma,
) {
  const { models, defaultModel } = await getVoiceModels({ organizationId }, db);
  const isOffered = models.some(({ id }) => id === chosenModel);
  return isOffered ? chosenModel : defaultModel;
}

/** Without asking a provider for its list, which the Reviewer would wait for. */
async function getDefaultModel(
  { organizationId }: { organizationId: string },
  db: typeof prisma,
) {
  const [settings, connection] = await Promise.all([
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { model: true },
    }),
    getAiConnectionInUse({ organizationId }, db),
  ]);
  const model = decideAssistantModel({
    connection,
    claudeModel: settings?.model ?? VOICE_SETTINGS_DEFAULTS.model,
  });
  if (model) return model;
  // None was chosen for the connection: only its list tells the first one.
  const { defaultModel } = await getVoiceModels({ organizationId }, db);
  return defaultModel;
}

type ContinueConversationInput = {
  projectId: string;
  reviewerId: string;
  conversationId: string;
  livekit: LivekitConfig;
};

/** The Reviewer's own conversation, with its agent called back. */
async function continueConversation(
  { projectId, reviewerId, conversationId, livekit }: ContinueConversationInput,
  db: typeof prisma,
) {
  const conversation = await db.voiceConversation.findFirst({
    where: { id: conversationId, projectId, reviewerId },
    select: { id: true },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  await db.$transaction(async (tx) => {
    // One request at a time per conversation: two page loads at once would
    // both find the agent missing, and each would call one.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${conversation.id}))`;
    const room = await getVoiceRoom({
      conversationId: conversation.id,
      livekit,
    });
    if (room && !room.hasAgent) {
      await requestVoiceAgent({ conversationId: conversation.id, livekit });
    }
  }, LOCK_OPTIONS);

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
