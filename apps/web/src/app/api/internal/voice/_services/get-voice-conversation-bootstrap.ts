import {
  OPEN_FEEDBACK_STATUSES,
  readRequestType,
} from "@/app/_domains/feedback";
import { readEffort, VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { anthropicKeyCipher } from "@/app/_domains/voice/_services/anthropic-key-crypto";
import { getClaudeSignIn } from "@/app/_domains/voice/_services/get-claude-sign-in";
import { getVoiceAllowance } from "@/app/_domains/voice/_services/get-voice-allowance";
import { getVoiceModels } from "@/app/_domains/voice/_services/get-voice-models";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { ConversationBootstrap } from "@workspace/voice-protocol";

const RECENT_COMMENTS = 15;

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
  const [settings, voiceModels, apiKey, signIn, allowance, comments] =
    await Promise.all([
      db.voiceSettings.findUnique({
        where: { id: VOICE_SETTINGS_ID },
        select: { effort: true },
      }),
      getVoiceModels({ organizationId }, db),
      db.anthropicApiKey.findUnique({
        where: { organizationId },
        select: { ciphertext: true },
      }),
      getClaudeSignIn({ organizationId }, db),
      getVoiceAllowance({ organizationId }, db),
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
    claudeSessionId: conversation.claudeSessionId,
    model: voiceModels.defaultModel,
    offeredModels: voiceModels.models.map(({ id }) => id),
    effort: readEffort(settings?.effort),
    // A key this server cannot read throws: without it the agent would
    // quietly run on another one, billed to somebody else.
    anthropicApiKey: apiKey
      ? anthropicKeyCipher.decrypt(apiKey.ciphertext)
      : null,
    claudeSubscription: signIn === "subscription",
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
