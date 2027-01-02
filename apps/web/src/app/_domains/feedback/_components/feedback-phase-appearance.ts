import { Scale } from "lucide-react";
import type { FeedbackPhase } from "../_types/feedback-phase";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";

// The other phases look like their one Status. Acceptance holds several, each
// with a colour of its own, so it has none.
const ACCEPTANCE_APPEARANCE = {
  icon: Scale,
  iconClassName: "text-muted-foreground",
};

/** The icon of a phase, and its colour. */
export function getFeedbackPhaseAppearance(phase: FeedbackPhase) {
  return phase === "acceptance"
    ? ACCEPTANCE_APPEARANCE
    : getFeedbackStatusAppearance(phase);
}
