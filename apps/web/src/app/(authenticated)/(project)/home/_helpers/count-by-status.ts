import type { FeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";

// The columns of the Task board, in its order. Archived Feedback is off it.
export const BOARD_STATUSES = [
  "new",
  "in_progress",
  "resolved",
] as const satisfies FeedbackStatus[];

export type BoardStatus = (typeof BOARD_STATUSES)[number];

export type StatusCount = {
  status: BoardStatus;
  count: number;
};

/** How many Feedback each column of the Task board has. */
export function countByStatus(feedback: { status: string }[]): StatusCount[] {
  return BOARD_STATUSES.map((status) => ({
    status,
    count: feedback.filter((item) => item.status === status).length,
  }));
}
