import { cn } from "@workspace/ui/lib/utils";
import { getFeedbackPhaseLabel } from "../_helpers/feedback-phase";
import { readFeedbackStatusLabel } from "../_helpers/feedback-status-label";
import type { FeedbackPhase } from "../_types/feedback-phase";
import { getFeedbackPhaseAppearance } from "./feedback-phase-appearance";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";

type FeedbackStatusNameProps = {
  status: string;
  iconClassName?: string;
};

/** The icon and the label of a Status, for a row or a badge that lists it. */
export function FeedbackStatusName({
  status,
  iconClassName,
}: FeedbackStatusNameProps) {
  const appearance = getFeedbackStatusAppearance(status);
  const StatusIcon = appearance.icon;
  return (
    <>
      <StatusIcon
        className={cn("size-3.5", appearance.iconClassName, iconClassName)}
        aria-hidden
      />
      {readFeedbackStatusLabel(status)}
    </>
  );
}

type FeedbackPhaseNameProps = {
  phase: FeedbackPhase;
  iconClassName?: string;
};

/** The same for a phase. */
export function FeedbackPhaseName({
  phase,
  iconClassName,
}: FeedbackPhaseNameProps) {
  const appearance = getFeedbackPhaseAppearance(phase);
  const PhaseIcon = appearance.icon;
  return (
    <>
      <PhaseIcon
        className={cn("size-3.5", appearance.iconClassName, iconClassName)}
        aria-hidden
      />
      {getFeedbackPhaseLabel(phase)}
    </>
  );
}
