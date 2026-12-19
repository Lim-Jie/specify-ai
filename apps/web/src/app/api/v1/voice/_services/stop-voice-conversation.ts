import { NotFoundError } from "@/server/errors/domain-errors";
import { createLivekitRoomClient } from "@/server/livekit/livekit-clients";
import { getLivekitConfig } from "@/server/livekit/livekit-config";
import { prisma } from "@workspace/db";
import { roomNameFor } from "@workspace/voice-protocol";

type StopVoiceConversationInput = {
  conversationId: string;
  projectId: string;
  reviewerId: string;
};

/** Ends a conversation the Reviewer closed. Ending it twice changes nothing. */
export async function stopVoiceConversation(
  { conversationId, projectId, reviewerId }: StopVoiceConversationInput,
  db: typeof prisma = prisma,
) {
  const conversation = await db.voiceConversation.findFirst({
    where: { id: conversationId, projectId, reviewerId },
    select: { status: true },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  if (conversation.status === "active") {
    await db.voiceConversation.update({
      where: { id: conversationId },
      data: { status: "ended", endedAt: new Date(), endedReason: "user" },
    });
  }

  const livekit = getLivekitConfig();
  if (!livekit) return;
  // Closing the room sends the agent away even when it missed the page's word.
  // A room that is already closed answers with an error.
  await createLivekitRoomClient(livekit)
    .deleteRoom(roomNameFor(conversationId))
    .catch(() => {});
}
