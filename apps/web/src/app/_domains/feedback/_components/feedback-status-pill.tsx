import { cn } from "@workspace/ui/lib/utils";
import { readFeedbackStatusLabel } from "../_helpers/feedback-status-label";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";

type FeedbackStatusPillProps = {
  status: string;
  className?: string;
};

export function FeedbackStatusPill({
  status,
  className,
}: FeedbackStatusPillProps) {
  const appearance = getFeedbackStatusAppearance(status);
  const StatusIcon = appearance.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        appearance.pillClassName,
        className,
      )}
    >
      <StatusIcon className="size-3" />
      {readFeedbackStatusLabel(status)}
    </span>
  );
}
