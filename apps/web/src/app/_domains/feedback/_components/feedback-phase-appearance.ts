import { Scale } from "lucide-react";
import type { FeedbackPhase } from "../_types/feedback-phase";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";

// Acceptance holds several Statuses. The other phases look like their one.
const FEEDBACK_PHASE_APPEARANCE = {
  new: {
    ...getFeedbackStatusAppearance("new"),
    fillClassName: "bg-blue-600",
    onFillClassName: "text-white",
  },
  acceptance: {
    icon: Scale,
    iconClassName: "text-violet-500",
    pillClassName:
      "border-violet-600/30 bg-violet-600/10 text-violet-700 dark:text-violet-300",
    fillClassName: "bg-violet-600",
    onFillClassName: "text-white",
  },
  in_progress: {
    ...getFeedbackStatusAppearance("in_progress"),
    fillClassName: "bg-amber-500",
    onFillClassName: "text-black",
  },
  resolved: {
    ...getFeedbackStatusAppearance("resolved"),
    // The token itself is too light under white text of this size.
    fillClassName: "bg-[color-mix(in_oklab,var(--success)_85%,black)]",
    onFillClassName: "text-white",
  },
} as const;

/**
 * How a phase looks. Text on its solid fill has the colour that keeps it
 * readable there, at least 4.5 to 1 in both themes.
 */
export function getFeedbackPhaseAppearance(phase: FeedbackPhase) {
  return FEEDBACK_PHASE_APPEARANCE[phase];
}
