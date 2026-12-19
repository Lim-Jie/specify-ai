import type { RequestType } from "@/app/_domains/feedback";

// The Task board's `type` query parameter. Absent means every Feedback.
export const BOARD_REQUEST_TYPES = [
  "frontend",
  "backend",
  "both",
  "unclassified",
] as const;

export type BoardRequestType = (typeof BOARD_REQUEST_TYPES)[number];

export function matchesBoardRequestType(
  item: { requestType: RequestType | null },
  filter: BoardRequestType | null,
): boolean {
  if (filter === null) return true;
  return (item.requestType ?? "unclassified") === filter;
}
