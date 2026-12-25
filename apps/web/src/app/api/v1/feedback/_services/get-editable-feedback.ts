import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { feedbackDecidedError } from "../_helpers/feedback-decided-error";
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
    throw feedbackDecidedError();
  }

  return feedback;
}

export type GetEditableFeedbackOutput = Awaited<
  ReturnType<typeof getEditableFeedback>
>;
