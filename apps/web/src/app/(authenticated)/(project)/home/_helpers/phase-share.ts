import type { PhaseCount } from "@/app/_domains/feedback/_helpers/feedback-phase";
import type { FeedbackPhase } from "@/app/_domains/feedback/_types/feedback-phase";

type PhaseStep = PhaseCount & {
  /** The phase whose colour the step stands on. Null without comments. */
  fillPhase: FeedbackPhase | null;
};

/**
 * The steps of a track that the phases fill in order, each by its share of the
 * comments. The steps stand at equal distances, the first at the start of the
 * track and the last at its end.
 */
export function getPhaseSteps(counts: PhaseCount[]): PhaseStep[] {
  const total = getTotalCount(counts);
  const filled = counts.filter(({ count }) => count > 0);
  const lastIndex = counts.length - 1;

  return counts.map((phaseCount, index) => {
    let end = 0;
    const under = filled.find(({ count }) => {
      end += count;
      // In whole numbers: thirds do not survive a division.
      return end * lastIndex > index * total;
    });
    // Nothing starts at the very end, so the last fill is under the last step.
    return {
      ...phaseCount,
      fillPhase: (under ?? filled.at(-1))?.phase ?? null,
    };
  });
}

export function getTotalCount(counts: PhaseCount[]): number {
  return counts.reduce((total, { count }) => total + count, 0);
}

/**
 * As in "3 comments, 25% of all comments", for those who do not see the
 * colours.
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
