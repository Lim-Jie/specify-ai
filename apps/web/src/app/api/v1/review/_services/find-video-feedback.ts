import { prisma } from "@workspace/db";

/**
 * A Feedback of this Video, or null: whoever opens the Share link sees every
 * Feedback of its Video, so the Video is the whole access rule for its timeline.
 */
export async function findVideoFeedback({
  feedbackId,
  videoId,
}: {
  feedbackId: string;
  videoId: string;
}) {
  return prisma.feedback.findFirst({
    where: { id: feedbackId, videoId },
    select: { id: true },
  });
}

export type FindVideoFeedbackOutput = Awaited<
  ReturnType<typeof findVideoFeedback>
>;
