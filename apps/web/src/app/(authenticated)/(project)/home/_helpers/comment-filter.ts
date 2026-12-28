import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import {
  FeedbackPhaseEnum,
  getPhaseStatuses,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import type { FeedbackPhase } from "@/app/_domains/feedback/_types/feedback-phase";
import type { VisibleFeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";

/** What the comments on Home are narrowed to, as the address holds it. */
export type CommentFilter = FeedbackPhase | VisibleFeedbackStatus;

/** A phase of one Status shares its name, so it is here once. */
export const COMMENT_FILTERS: CommentFilter[] = [
  ...new Set<CommentFilter>([
    ...FeedbackPhaseEnum.options,
    ...VisibleFeedbackStatusEnum.options,
  ]),
];

/** The Statuses a filter lets through. */
export function getFilterStatuses(
  filter: CommentFilter,
): VisibleFeedbackStatus[] {
  const status = VisibleFeedbackStatusEnum.safeParse(filter);
  return status.success
    ? [status.data]
    : getPhaseStatuses(FeedbackPhaseEnum.parse(filter));
}

/** Mixed when the filter is one of the Statuses inside the phase. */
export function getPhasePressedState(
  filter: CommentFilter | null,
  phase: FeedbackPhase,
): boolean | "mixed" {
  if (filter === null) return false;
  if (filter === phase) return true;
  const statuses: CommentFilter[] = getPhaseStatuses(phase);
  return statuses.includes(filter) && "mixed";
}

/** What an empty list says about the filter that empties it. */
export function getEmptyFilterMessage(filter: CommentFilter | null): string {
  return FeedbackPhaseEnum.safeParse(filter).success
    ? "No comments in this phase."
    : "No comments with this status.";
}
