import {
  formatTicketId,
  getFeedbackTitle,
  readRequestType,
} from "@/app/_domains/feedback";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetVoiceConversationInput } from "./get-voice-conversation.schema";

/** One voice conversation: its transcript and the Feedback it produced. */
export async function getVoiceConversation(
  { conversationId, userId }: GetVoiceConversationInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const conversation = await db.voiceConversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      createdAt: true,
      project: { select: { organizationId: true, ticketPrefix: true } },
      reviewer: { select: { id: true, name: true, colorSlot: true } },
      messages: {
        orderBy: { at: "asc" },
        select: {
          id: true,
          role: true,
          text: true,
          pageUrl: true,
          interrupted: true,
          at: true,
        },
      },
      feedback: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          ticketNumber: true,
          comment: true,
          status: true,
          requestType: true,
        },
      },
    },
  });

  if (!conversation) {
    throw new NotFoundError("Conversation not found.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: conversation.project.organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  return {
    id: conversation.id,
    createdAt: conversation.createdAt,
    reviewer: conversation.reviewer,
    messages: conversation.messages,
    feedback: conversation.feedback.map((item) => ({
      id: item.id,
      ticketId: formatTicketId(
        conversation.project.ticketPrefix,
        item.ticketNumber,
      ),
      title: getFeedbackTitle(item),
      status: item.status,
      requestType: readRequestType(item.requestType),
    })),
  };
}

export type GetVoiceConversationOutput = Awaited<
  ReturnType<typeof getVoiceConversation>
>;
