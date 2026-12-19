import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { LogMessages } from "@workspace/voice-protocol";

/** Adds to a conversation's transcript. A message sent twice is stored once. */
export async function createVoiceMessages(
  { conversationId, messages }: LogMessages & { conversationId: string },
  db: typeof prisma = prisma,
) {
  // In one transaction: an open dashboard refetches on the new activity time,
  // and must then find the messages.
  await db.$transaction(async (tx) => {
    const { count } = await tx.voiceConversation.updateMany({
      where: { id: conversationId },
      data: { lastActivityAt: new Date() },
    });
    if (count === 0) throw new NotFoundError("Conversation not found.");

    await tx.voiceMessage.createMany({
      data: messages.map((message) => ({
        id: message.id,
        conversationId,
        role: message.role,
        text: message.text,
        toolName: message.toolName,
        pageUrl: message.pageUrl,
        interrupted: message.interrupted,
        at: new Date(message.at),
      })),
      skipDuplicates: true,
    });
  });
}
