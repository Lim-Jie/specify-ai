import { listFeedbackTimeline } from "@/app/_domains/feedback/_services/list-feedback-timeline";
import { prisma } from "@workspace/db";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { GetFeedbackTimelineInput } from "./get-feedback-timeline.schema";

/** The timeline of a Feedback, for a Member of its Organization. */
export async function getFeedbackTimeline(
  { feedbackId, userId }: GetFeedbackTimelineInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);
  return listFeedbackTimeline(
    { feedbackId, viewer: { kind: "member", userId } },
    db,
  );
}

export type GetFeedbackTimelineOutput = Awaited<
  ReturnType<typeof getFeedbackTimeline>
>;
