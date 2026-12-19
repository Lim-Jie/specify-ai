import { prisma } from "@workspace/db";
import type { PastConversations } from "@workspace/voice-protocol";

type ListPastConversationsInput = { projectId: string; reviewerId: string };

const SHOWN = 20;
const TITLE_LENGTH = 160;
/** An agent that was cut off never marked its conversation as ended. */
const QUIET_FOR_MS = 10 * 60 * 1000;
/** Claude deletes what it remembers of a talk after this long without use. */
const REMEMBERED_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * The conversations a Reviewer can go on with, the latest first. One that is
 * still going on is left out: taking it over would throw out whoever talks.
 */
export async function listPastConversations(
  { projectId, reviewerId }: ListPastConversationsInput,
  db: typeof prisma = prisma,
): Promise<PastConversations> {
  const now = Date.now();
  const conversations = await db.voiceConversation.findMany({
    where: {
      projectId,
      reviewerId,
      messages: { some: { role: "user" } },
      // Without it the assistant would know nothing of what the User reads.
      claudeSessionId: { not: null },
      lastActivityAt: { gt: new Date(now - REMEMBERED_FOR_MS) },
      OR: [
        { status: "ended" },
        { lastActivityAt: { lt: new Date(now - QUIET_FOR_MS) } },
      ],
    },
    orderBy: { lastActivityAt: "desc" },
    take: SHOWN,
    select: {
      id: true,
      lastActivityAt: true,
      messages: {
        where: { role: "user" },
        orderBy: { at: "asc" },
        take: 1,
        select: { text: true },
      },
    },
  });

  return {
    conversations: conversations.map(({ id, lastActivityAt, messages }) => ({
      id,
      title: messages[0]?.text.slice(0, TITLE_LENGTH) ?? "",
      lastActivityAt: lastActivityAt.toISOString(),
    })),
  };
}

export type ListPastConversationsOutput = Awaited<
  ReturnType<typeof listPastConversations>
>;
