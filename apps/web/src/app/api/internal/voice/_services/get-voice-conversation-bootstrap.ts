import {
  OPEN_FEEDBACK_STATUSES,
  readRequestType,
} from "@/app/_domains/feedback";
import { readEffort, VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { getAiSignIn } from "@/app/_domains/voice/_services/get-ai-sign-in";
import { getSpeechKey } from "@/app/_domains/voice/_services/get-speech-key";
import { getVoiceAllowance } from "@/app/_domains/voice/_services/get-voice-allowance";
import { getVoiceModels } from "@/app/_domains/voice/_services/get-voice-models";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import {
  type AiSignIn,
  type ConversationBootstrap,
  isClaudeModel,
  type TurnRole,
} from "@workspace/voice-protocol";

const RECENT_COMMENTS = 15;
/** The most that the contract takes. */
const HISTORY_MESSAGES = 60;
const CONSULTANT: TurnRole = "consultant";

/** All the voice agent needs to start or resume a conversation. */
export async function getVoiceConversationBootstrap(
  { conversationId }: { conversationId: string },
  db: typeof prisma = prisma,
): Promise<ConversationBootstrap> {
  const conversation = await db.voiceConversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      claudeSessionId: true,
      project: {
        select: { id: true, name: true, siteUrl: true, organizationId: true },
      },
      reviewer: { select: { name: true } },
    },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  const { organizationId, ...project } = conversation.project;
  // A key this server cannot read throws, here and for speech.
  const [
    settings,
    voiceModels,
    ai,
    speech,
    allowance,
    history,
    lastAnswer,
    comments,
  ] = await Promise.all([
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { effort: true },
    }),
    getVoiceModels({ organizationId }, db),
    getAiSignIn({ organizationId }, db),
    getSpeechKey({ organizationId }, db),
    getVoiceAllowance({ organizationId }, db),
    listHistory(conversation.id, db),
    db.voiceUsage.findFirst({
      where: { conversationId: conversation.id, role: CONSULTANT },
      orderBy: { createdAt: "desc" },
      select: { model: true },
    }),
    db.feedback.findMany({
      where: {
        projectId: conversation.project.id,
        status: { in: OPEN_FEEDBACK_STATUSES },
      },
      orderBy: { createdAt: "desc" },
      take: RECENT_COMMENTS,
      select: {
        comment: true,
        pageUrl: true,
        status: true,
        requestType: true,
      },
    }),
  ]);

  return {
    id: conversation.id,
    project,
    reviewerName: conversation.reviewer.name,
    // A resumed session gets no `history`, and would miss what another provider
    // answered since.
    claudeSessionId:
      lastAnswer && !isClaudeModel(lastAnswer.model)
        ? null
        : conversation.claudeSessionId,
    model: voiceModels.defaultModel,
    offeredModels: voiceModels.models.map(({ id }) => id),
    effort: readEffort(settings?.effort),
    ai,
    speech,
    history,
    ...describeClaude(ai),
    allowance: { allowed: allowance.allowed, reason: allowance.reason },
    recentComments: comments.map((comment) => ({
      ...comment,
      requestType: readRequestType(comment.requestType),
    })),
  };
}

export type GetVoiceConversationBootstrapOutput = Awaited<
  ReturnType<typeof getVoiceConversationBootstrap>
>;

/** What was said last, oldest first. What the tools did is left out. */
async function listHistory(conversationId: string, db: typeof prisma) {
  const messages = await db.voiceMessage.findMany({
    where: { conversationId, role: { in: ["user", "assistant"] } },
    orderBy: { at: "desc" },
    take: HISTORY_MESSAGES,
    select: { role: true, text: true },
  });
  return messages.reverse().map(({ role, text }) => ({
    role: role === "user" ? ("user" as const) : ("assistant" as const),
    text,
  }));
}

/** For a voice agent that knows Claude alone. */
function describeClaude(ai: AiSignIn | null) {
  const isClaude = ai?.provider === "anthropic";
  return {
    anthropicApiKey: isClaude && ai.kind === "api_key" ? ai.apiKey : null,
    claudeSubscription: isClaude && ai.kind === "subscription",
  };
}
