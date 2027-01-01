import type { FeedbackStatus } from "../_types/feedback-status";
import { FeedbackStatusEnum } from "./feedback-status";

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

/** The label of a stored Status, which the database keeps as any text. */
export function readFeedbackStatusLabel(status: string) {
  const parsed = FeedbackStatusEnum.safeParse(status);
  return parsed.success ? getFeedbackStatusLabel(parsed.data) : status;
}
