import { prisma } from "@workspace/db";
import type { CreateFeedbackInput } from "./create-feedback.schema";

type FindDraftedFeedbackInput = {
  projectId: string;
  reviewerId: string;
  data: CreateFeedbackInput;
};

/**
 * The Feedback that this draft of the voice assistant already became, or null.
 * A second try whose first answer was lost gets the same Feedback instead of a
 * duplicate. Only its id, which is all that the assistant reads of the answer.
 */
export async function findDraftedFeedback({
  projectId,
  reviewerId,
  data: { voiceConversationId, metadata },
}: FindDraftedFeedbackInput) {
  const draftId: unknown = metadata?.draftId;
  if (!voiceConversationId || typeof draftId !== "string") return null;

  return prisma.feedback.findFirst({
    where: {
      projectId,
      reviewerId,
      voiceConversationId,
      metadata: { path: ["draftId"], equals: draftId },
    },
    select: { id: true },
  });
}

export type FindDraftedFeedbackOutput = Awaited<
  ReturnType<typeof findDraftedFeedback>
>;
