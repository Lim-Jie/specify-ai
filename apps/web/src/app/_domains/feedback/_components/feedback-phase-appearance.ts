import { Scale } from "lucide-react";
import type { FeedbackPhase } from "../_types/feedback-phase";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";

const ACCEPTANCE_APPEARANCE = {
  icon: Scale,
  iconClassName: "text-violet-500",
  pillClassName:
    "border-violet-600/30 bg-violet-600/10 text-violet-700 dark:text-violet-300",
} as const;

/** The other phases hold one Status each, and look like it. */
export function getFeedbackPhaseAppearance(phase: FeedbackPhase) {
  return phase === "acceptance"
    ? ACCEPTANCE_APPEARANCE
    : getFeedbackStatusAppearance(phase);
}
