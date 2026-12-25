import type { FeedbackStatus } from "../_types/feedback-status";

// The dashboard's labels: the stored "closed" reads as "Archived".
const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  new: "New",
  approved: "Approved",
  partially_approved: "Partially approved",
  rejected: "Rejected",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Archived",
};

export function getFeedbackStatusLabel(status: FeedbackStatus) {
  return FEEDBACK_STATUS_LABELS[status];
}
