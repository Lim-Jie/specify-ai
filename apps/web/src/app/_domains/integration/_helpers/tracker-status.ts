import type { FeedbackStatus } from "@/app/_domains/feedback";

/** The Statuses a Tracker has a place for. */
export type TrackerStatus = Exclude<
  FeedbackStatus,
  "approved" | "partially_approved" | "rejected"
>;

/**
 * The Status a Tracker shows for a Feedback's own (ADR-0025). No Tracker has a
 * place for a decision: work that is approved has not started, and work that is
 * rejected will not be done, which is where an Archived Feedback has its Issue.
 * So an Issue in either place mirrors the decision, and never undoes it.
 */
export function toTrackerStatus(status: FeedbackStatus): TrackerStatus {
  switch (status) {
    case "approved":
    case "partially_approved":
      return "new";
    case "rejected":
      return "closed";
    default:
      return status;
  }
}
