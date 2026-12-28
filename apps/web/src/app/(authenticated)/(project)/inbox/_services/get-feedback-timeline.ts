import { listFeedbackTimeline } from "@/app/_domains/feedback/_services/list-feedback-timeline";
import { prisma } from "@workspace/db";
import { buildStatusHistory } from "../_helpers/build-status-history";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { GetFeedbackTimelineInput } from "./get-feedback-timeline.schema";

/**
 * The timeline of a Feedback and the Statuses it has been in, for a Member of
 * its Organization.
 */
export async function getFeedbackTimeline(
  { feedbackId, userId }: GetFeedbackTimelineInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);
  const { entries } = await listFeedbackTimeline(
    { feedbackId, viewer: { kind: "member", userId } },
    db,
  );
  const { status } = await db.feedback.findUniqueOrThrow({
    where: { id: feedbackId },
    select: { status: true },
  });

  return { entries, statusHistory: buildStatusHistory(entries, status) };
}

export type GetFeedbackTimelineOutput = Awaited<
  ReturnType<typeof getFeedbackTimeline>
>;
