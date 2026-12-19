import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateConversation } from "@workspace/voice-protocol";

/** Stores what the voice agent reports about a conversation. */
export async function updateVoiceConversation(
  {
    conversationId,
    claudeSessionId,
    ended,
  }: UpdateConversation & { conversationId: string },
  db: typeof prisma = prisma,
) {
  const conversation = await db.voiceConversation.findUnique({
    where: { id: conversationId },
    select: { status: true },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  await db.voiceConversation.update({
    where: { id: conversationId },
    data: {
      claudeSessionId,
      // The first reason stays: the Reviewer closing the conversation is what
      // makes the agent report its own end a moment later.
      ...(ended && conversation.status === "active"
        ? { status: "ended", endedAt: new Date(), endedReason: ended.reason }
        : {}),
    },
  });
}
