import type { FeedbackStatus } from "../_types/feedback-status";

export type StatusCount<S extends FeedbackStatus = FeedbackStatus> = {
  status: S;
  count: number;
};

/** How many Feedback each of `statuses` has, in the order given. */
export function countByStatus<S extends FeedbackStatus>(
  feedback: { status: string }[],
  statuses: readonly S[],
): StatusCount<S>[] {
  return statuses.map((status) => ({
    status,
    count: feedback.filter((item) => item.status === status).length,
  }));
}
