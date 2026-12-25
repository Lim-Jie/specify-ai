import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { ConflictError } from "@/server/errors/domain-errors";
import { getProjectFeedback } from "./get-project-feedback";

type GetEditableFeedbackInput = {
  feedbackId: string;
  projectId: string;
};

/**
 * The Feedback of a Project the widget may still edit or delete: only while it
 * is `new`. After that the team has answered it, and the answer would no longer
 * be about the words it was given to.
 */
export async function getEditableFeedback({
  feedbackId,
  projectId,
}: GetEditableFeedbackInput) {
  const feedback = await getProjectFeedback({ feedbackId, projectId });

  if (feedback.status !== FeedbackStatusEnum.enum.new) {
    // No period: this copy is the published widget API contract.
    throw new ConflictError(
      "The team has already reviewed this feedback, so it can no longer be changed",
    );
  }

  return feedback;
}

export type GetEditableFeedbackOutput = Awaited<
  ReturnType<typeof getEditableFeedback>
>;
