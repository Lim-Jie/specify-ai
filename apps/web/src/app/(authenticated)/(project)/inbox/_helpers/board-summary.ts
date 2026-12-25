import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import {
  countByStatus,
  type StatusCount,
} from "@/app/_domains/feedback/_helpers/count-by-status";
import { differenceInCalendarDays } from "date-fns";
import type { BoardStatus } from "./board-columns";

// A New Feedback nobody has moved for this long is flagged as waiting.
export const WAITING_THRESHOLD_DAYS = 3;

type BoardFeedback = {
  status: string;
  createdAt: Date;
  assignee: unknown;
};

type BoardSummary = {
  total: number;
  /** One per Status of the board, in its order. */
  statusCounts: StatusCount<BoardStatus>[];
  resolvedPercent: number;
  unassignedNewCount: number;
  oldestNewWaitingDays: number;
};

export function getWaitingDays(createdAt: Date, now: Date) {
  return Math.max(0, differenceInCalendarDays(now, createdAt));
}

export function isWaitingTooLong(feedback: BoardFeedback, now: Date) {
  return (
    feedback.status === "new" &&
    getWaitingDays(feedback.createdAt, now) >= WAITING_THRESHOLD_DAYS
  );
}

export function getBoardSummary(
  feedback: BoardFeedback[],
  now: Date,
): BoardSummary {
  const statusCounts = countByStatus(
    feedback,
    VisibleFeedbackStatusEnum.options,
  );
  const total = statusCounts.reduce((sum, { count }) => sum + count, 0);
  const newItems = feedback.filter((f) => f.status === "new");
  const resolvedCount = feedback.filter((f) => f.status === "resolved").length;

  return {
    total,
    statusCounts,
    resolvedPercent: total ? Math.round((resolvedCount / total) * 100) : 0,
    unassignedNewCount: newItems.filter((f) => !f.assignee).length,
    oldestNewWaitingDays: Math.max(
      0,
      ...newItems.map((f) => getWaitingDays(f.createdAt, now)),
    ),
  };
}
