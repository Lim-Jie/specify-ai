import type { PhaseCount } from "@/app/_domains/feedback/_helpers/feedback-phase";

/**
 * How far the comments have come on their way through the phases, taken
 * together: 0 while every one stands in the first phase, 1 once every one
 * stands in the last. Null without comments.
 */
export function getPhaseProgress(counts: PhaseCount[]): number | null {
  const total = getTotalCount(counts);
  if (total === 0) return null;
  const steps = counts.reduce(
    (sum, { count }, index) => sum + count * index,
    0,
  );
  return steps / (total * (counts.length - 1));
}

export function getTotalCount(counts: PhaseCount[]): number {
  return counts.reduce((total, { count }) => total + count, 0);
}

/**
 * As in "3 comments, 25% of all comments", for those who do not see the line
 * above the phases.
 */
export function describePhaseShare(
  count: number,
  total: number,
  totalName: string,
): string {
  const comments = `${count.toLocaleString("en-US")} ${count === 1 ? "comment" : "comments"}`;
  if (total === 0) return comments;
  return `${comments}, ${getSharePercent(count, total)}% of ${totalName}`;
}

/** Only no comments at all is 0, and only every comment is 100. */
function getSharePercent(count: number, total: number): number {
  if (count === 0) return 0;
  if (count === total) return 100;
  return Math.min(99, Math.max(1, Math.round((count / total) * 100)));
}
