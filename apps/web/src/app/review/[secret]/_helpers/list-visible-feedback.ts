import {
  type FeedbackStatus,
  OPEN_FEEDBACK_STATUSES,
} from "@/app/_domains/feedback";

type ListedFeedback = {
  status: FeedbackStatus;
  startMs: number;
  createdAt: string;
};

// Feedback with nothing left to do stays out of the way until asked for.
export function isHiddenByDefault(status: FeedbackStatus) {
  return !OPEN_FEEDBACK_STATUSES.some((open) => open === status);
}

/**
 * The Feedback the review page lists, chronological by in point (earliest
 * posted first on a tie), and how many the "Show resolved" toggle hides.
 */
export function listVisibleFeedback<T extends ListedFeedback>(
  items: readonly T[],
  showResolved: boolean,
) {
  const sorted = [...items].sort(
    (a, b) => a.startMs - b.startMs || a.createdAt.localeCompare(b.createdAt),
  );
  const hiddenCount = sorted.filter((item) =>
    isHiddenByDefault(item.status),
  ).length;
  const visible = showResolved
    ? sorted
    : sorted.filter((item) => !isHiddenByDefault(item.status));

  return { visible, hiddenCount };
}
