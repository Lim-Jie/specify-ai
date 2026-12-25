import type { z } from "zod";
import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";

export const BOARD_COLUMNS = [
  { id: "new", title: "New" },
  { id: "decision", title: "Decision" },
  { id: "in_progress", title: "In progress" },
  { id: "resolved", title: "Resolved" },
] as const;

export type BoardColumnId = (typeof BOARD_COLUMNS)[number]["id"];

export type BoardStatus = z.infer<typeof VisibleFeedbackStatusEnum>;

// Keyed by Status, so a new one cannot be left without a column.
const COLUMN_ID_BY_STATUS: Record<BoardStatus, BoardColumnId> = {
  new: "new",
  approved: "decision",
  partially_approved: "decision",
  rejected: "decision",
  in_progress: "in_progress",
  resolved: "resolved",
};

/** Null for an Archived Feedback, which is off the board. */
export function getBoardColumnId(status: BoardStatus): BoardColumnId;
export function getBoardColumnId(status: string): BoardColumnId | null;
export function getBoardColumnId(status: string): BoardColumnId | null {
  const parsed = VisibleFeedbackStatusEnum.safeParse(status);
  return parsed.success ? COLUMN_ID_BY_STATUS[parsed.data] : null;
}

/** Several for Decision, whose cards each keep their own. */
export function getBoardColumnStatuses(columnId: BoardColumnId): BoardStatus[] {
  return VisibleFeedbackStatusEnum.options.filter(
    (status) => COLUMN_ID_BY_STATUS[status] === columnId,
  );
}

/**
 * The Status a card takes when it is dropped on a column, or null when the
 * column holds several and the User has to say which. A card dropped in its own
 * column keeps the one it has.
 */
export function getDropStatus(
  currentStatus: string,
  columnId: BoardColumnId,
): BoardStatus | null {
  const statuses = getBoardColumnStatuses(columnId);
  const kept = statuses.find((status) => status === currentStatus);
  if (kept) return kept;
  const [only, ...others] = statuses;
  return only && others.length === 0 ? only : null;
}
