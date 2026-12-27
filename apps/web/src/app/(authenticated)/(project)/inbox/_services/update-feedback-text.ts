import { joinFeedbackText } from "@/app/_domains/feedback";
import { ConflictError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { splitComment, withoutSecretsInWords } from "@workspace/widget-core";
import { requireMemberFeedback } from "./_member-feedback-access";
import type { UpdateFeedbackTextInput } from "./update-feedback-text.schema";

const TEXT_CHANGED =
  "The text has changed since you opened it. Cancel to read it, then edit again.";

/**
 * Rewrites the title and description of a Feedback, for a Member of its
 * Organization. These are a client's words, so the timeline says who did it
 * and when. What they said before is kept nowhere: an edit may be there to
 * remove a secret.
 */
export async function updateFeedbackText(
  {
    feedbackId,
    previousText,
    title,
    description,
    userId,
  }: UpdateFeedbackTextInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireMemberFeedback({ feedbackId, userId }, db);

  await db.$transaction(async (tx) => {
    const feedback = await tx.feedback.findUnique({
      where: { id: feedbackId },
      select: { comment: true, pageUrl: true, updatedAt: true },
    });

    if (!feedback) {
      throw new NotFoundError("Feedback not found.");
    }

    const comment = withoutSecretsInWords(
      joinFeedbackText({ title, description }),
      feedback.pageUrl,
    );
    const before = splitComment(feedback.comment);
    const after = splitComment(comment);
    if (
      before.title === after.title &&
      before.description === after.description
    ) {
      return;
    }

    if (feedback.comment !== previousText) {
      throw new ConflictError(TEXT_CHANGED);
    }

    // Of two saves at once, the second finds a newer date. The text itself
    // would not do: an older row may hold a secret that reading it hides.
    const { count } = await tx.feedback.updateMany({
      where: { id: feedbackId, updatedAt: feedback.updatedAt },
      data: { comment },
    });
    if (count === 0) {
      throw new ConflictError(TEXT_CHANGED);
    }

    await tx.feedbackEdit.create({
      data: { feedbackId, editorUserId: userId },
    });
  });

  return { id: feedbackId };
}
