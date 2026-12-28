import { hasLinkedIssues, type LinkedFeedback } from "./has-linked-issues";

type DeletedFeedback = LinkedFeedback & {
  status: string;
  voiceConversationId: string | null;
};

/** What deleting this Feedback removes, and what it leaves. */
export function getDeleteFeedbackNotice(feedback: DeletedFeedback) {
  return [
    "The item and its activity are deleted for everyone, your client included, with any picture and recording. This cannot be undone.",
    feedback.status !== "closed" && "To keep it, archive it instead.",
    hasLinkedIssues(feedback) && "Linked issues stay in their tracker.",
    feedback.voiceConversationId !== null && "Its conversation is kept.",
  ]
    .filter(Boolean)
    .join(" ");
}
