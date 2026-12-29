import { z } from "zod";
import type { FeedbackPhase } from "../_types/feedback-phase";
import type { VisibleFeedbackStatus } from "../_types/feedback-status";
import { VisibleFeedbackStatusEnum } from "./feedback-status";
import { getFeedbackStatusLabel } from "./feedback-status-label";

// The phases a Feedback moves through, in order. They only group the Statuses
// on the dashboard: what is stored, sent and mirrored stays a Status.
export const FeedbackPhaseEnum = z.enum([
  "new",
  "acceptance",
  "in_progress",
  "resolved",
]);

// Keyed by Status, so a new one cannot be left without a phase. Archived has
// none: it puts a Feedback away.
const PHASE_BY_STATUS: Record<VisibleFeedbackStatus, FeedbackPhase> = {
  new: "new",
  approved: "acceptance",
  partially_approved: "acceptance",
  rejected: "acceptance",
  in_progress: "in_progress",
  resolved: "resolved",
};

/** Every phase with its Statuses, in the order a menu or a filter lists them. */
export const PHASE_GROUPS = FeedbackPhaseEnum.options.map((phase) => {
  const statuses = getPhaseStatuses(phase);
  // The Statuses of a divided phase are listed under it, by their own names.
  return { phase, statuses, isDivided: statuses.length > 1 };
});

export function getPhaseStatuses(
  phase: FeedbackPhase,
): VisibleFeedbackStatus[] {
  return VisibleFeedbackStatusEnum.options.filter(
    (status) => PHASE_BY_STATUS[status] === phase,
  );
}

/** Null for an Archived Feedback. */
export function getFeedbackPhase(status: string): FeedbackPhase | null {
  const parsed = VisibleFeedbackStatusEnum.safeParse(status);
  return parsed.success ? PHASE_BY_STATUS[parsed.data] : null;
}

export function getFeedbackPhaseLabel(phase: FeedbackPhase): string {
  return phase === "acceptance" ? "Acceptance" : getFeedbackStatusLabel(phase);
}

export type PhaseCount = {
  phase: FeedbackPhase;
  count: number;
};

/** How many Feedback each phase has, without the Archived ones. */
export function countByPhase(feedback: { status: string }[]): PhaseCount[] {
  return FeedbackPhaseEnum.options.map((phase) => ({
    phase,
    count: feedback.filter((item) => getFeedbackPhase(item.status) === phase)
      .length,
  }));
}
