import type { VisibleFeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";

/** Ticks all of `statuses`, or unticks them when all of them are ticked. */
export function toggleStatuses(
  unticked: Set<VisibleFeedbackStatus>,
  statuses: VisibleFeedbackStatus[],
): Set<VisibleFeedbackStatus> {
  const next = new Set(unticked);
  const isAllTicked = statuses.every((status) => !unticked.has(status));
  for (const status of statuses) {
    if (isAllTicked) next.add(status);
    else next.delete(status);
  }
  return next;
}
