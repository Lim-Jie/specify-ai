import { Progress } from "@workspace/ui/components/progress";
import { planWindowLabel } from "../_helpers/plan-window-label";
import type { PlanUsage, PlanWindow } from "../_helpers/read-plan-usage";

type PlanUsageWindowsProps = {
  planUsage: PlanUsage;
  /** When Claude reported it, on the assistant's last turn. */
  reportedAt: Date | null;
};

/** How much of each limit of the Claude plan is used. */
export function PlanUsageWindows({
  planUsage,
  reportedAt,
}: PlanUsageWindowsProps) {
  return (
    <div className="flex flex-col gap-6">
      {planUsage.windows.map((window) => (
        <PlanWindowRow key={window.name} window={window} />
      ))}
      {reportedAt && (
        <p className="text-sm text-muted-foreground">
          As of {formatMoment(reportedAt)}
        </p>
      )}
    </div>
  );
}

type PlanWindowRowProps = {
  window: PlanWindow;
};

function PlanWindowRow({ window }: PlanWindowRowProps) {
  const label = planWindowLabel(window.name);
  const percent = Math.round(window.utilization * 100);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums">{percent}% used</span>
      </div>
      <Progress
        value={Math.min(100, Math.max(0, percent))}
        className="h-1.5"
        aria-label={label}
      />
      {window.resetsAt && (
        <span className="text-sm text-muted-foreground">
          Resets {formatMoment(new Date(window.resetsAt))}
        </span>
      )}
    </div>
  );
}

function formatMoment(date: Date) {
  return date.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
