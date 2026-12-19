import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { PastMessages } from "@workspace/voice-protocol";

type ListPastMessagesInput = {
  conversationId: string;
  projectId: string;
  reviewerId: string;
};

/** As many as the assistant's panel keeps. */
const KEPT = 300;

/** What was said in one of the Reviewer's own conversations, oldest first. */
export async function listPastMessages(
  { conversationId, projectId, reviewerId }: ListPastMessagesInput,
  db: typeof prisma = prisma,
): Promise<PastMessages> {
  const conversation = await db.voiceConversation.findFirst({
    where: { id: conversationId, projectId, reviewerId },
    select: {
      messages: {
        where: { role: { in: ["user", "assistant"] } },
        orderBy: { at: "desc" },
        take: KEPT,
        select: { id: true, role: true, text: true, at: true },
      },
    },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  return {
    messages: conversation.messages.reverse().map(({ id, role, text, at }) => ({
      id,
      role: role === "user" ? "user" : "assistant",
      text,
      at: at.toISOString(),
    })),
  };
}

export type ListPastMessagesOutput = Awaited<
  ReturnType<typeof listPastMessages>
>;
