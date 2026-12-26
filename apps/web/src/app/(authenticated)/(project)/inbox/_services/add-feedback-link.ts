import { upsertFeedbackLink } from "@/app/_domains/feedback/_services/upsert-feedback-link";
import { prisma } from "@workspace/db";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { AddFeedbackLinkInput } from "./add-feedback-link.schema";

/** Attaches a GitHub issue or pull request to a Feedback, for a Member of its Organization. */
export async function addFeedbackLink(
  { feedbackId, url, userId }: AddFeedbackLinkInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);
  return upsertFeedbackLink({ feedbackId, url }, db);
}
