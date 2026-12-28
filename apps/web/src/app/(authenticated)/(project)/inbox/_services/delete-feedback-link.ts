import { prisma } from "@workspace/db";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { DeleteFeedbackLinkInput } from "./delete-feedback-link.schema";

/** Detaches a link from a Feedback, for a Member of its Organization. */
export async function deleteFeedbackLink(
  { feedbackId, linkId, userId }: DeleteFeedbackLinkInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);
  // The link is looked up on this Feedback, whose access was just checked. One
  // that is already gone is no error: it is what the caller asked for.
  await db.feedbackLink.deleteMany({ where: { id: linkId, feedbackId } });

  return { id: linkId };
}
