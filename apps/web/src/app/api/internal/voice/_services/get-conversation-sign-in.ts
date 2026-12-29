import { getAiSignIn } from "@/app/_domains/voice/_services/get-ai-sign-in";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { CurrentSignIn } from "@workspace/voice-protocol";

/** The sign-in as it is now, for one that ends during a conversation. */
export async function getConversationSignIn(
  { conversationId }: { conversationId: string },
  db: typeof prisma = prisma,
): Promise<CurrentSignIn> {
  const conversation = await db.voiceConversation.findUnique({
    where: { id: conversationId },
    select: { project: { select: { organizationId: true } } },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  const { organizationId } = conversation.project;
  return { ai: await getAiSignIn({ organizationId }, db) };
}

export type GetConversationSignInOutput = Awaited<
  ReturnType<typeof getConversationSignIn>
>;
