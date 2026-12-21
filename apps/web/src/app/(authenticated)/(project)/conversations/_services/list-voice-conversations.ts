import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { ListVoiceConversationsInput } from "./list-voice-conversations.schema";

/**
 * A Project's voice conversations, the latest active first, and everyone who
 * had one, whoever the list is narrowed to.
 */
export async function listVoiceConversations(
  {
    projectId,
    reviewerId,
    limit,
    userId,
  }: ListVoiceConversationsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: project.organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const [conversations, reviewers] = await Promise.all([
    db.voiceConversation.findMany({
      where: { projectId, ...(reviewerId !== null && { reviewerId }) },
      orderBy: { lastActivityAt: "desc" },
      // One more than asked tells whether there is more to show.
      take: limit + 1,
      select: {
        id: true,
        lastActivityAt: true,
        reviewer: { select: { name: true, colorSlot: true } },
        messages: {
          where: { role: "user" },
          orderBy: { at: "asc" },
          take: 1,
          select: { text: true },
        },
        _count: {
          select: {
            // What was said, not what the assistant did in between.
            messages: { where: { role: { in: ["user", "assistant"] } } },
            feedback: true,
          },
        },
      },
    }),
    db.reviewer.findMany({
      where: { projectId, voiceConversations: { some: {} } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, colorSlot: true },
    }),
  ]);

  return {
    conversations: conversations
      .slice(0, limit)
      .map(({ id, lastActivityAt, reviewer, messages, _count }) => ({
        id,
        lastActivityAt,
        reviewer,
        firstWords: messages[0]?.text ?? null,
        messageCount: _count.messages,
        feedbackCount: _count.feedback,
      })),
    hasMore: conversations.length > limit,
    reviewers,
  };
}

export type ListVoiceConversationsOutput = Awaited<
  ReturnType<typeof listVoiceConversations>
>;
