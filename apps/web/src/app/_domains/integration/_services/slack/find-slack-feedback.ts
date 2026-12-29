import { FEEDBACK_TITLE_TRANSCRIPT_SELECT } from "@/app/_domains/feedback";
import { prisma } from "@workspace/db";

/** A Feedback with all that its Slack message is written from. */
export async function findSlackFeedback(
  feedbackId: string,
  db: typeof prisma = prisma,
) {
  return db.feedback.findUnique({
    where: { id: feedbackId },
    include: {
      reviewer: { select: { name: true } },
      video: { select: { title: true } },
      screenshot: { select: { key: true, bucket: true, provider: true } },
      // The title reads the stored first sentence, never the sentences.
      transcript: { select: FEEDBACK_TITLE_TRANSCRIPT_SELECT },
      recording: { select: { id: true } },
      slackMessage: true,
      project: {
        include: {
          slackLink: { include: { installation: true } },
        },
      },
    },
  });
}

export type FindSlackFeedbackOutput = Awaited<
  ReturnType<typeof findSlackFeedback>
>;
