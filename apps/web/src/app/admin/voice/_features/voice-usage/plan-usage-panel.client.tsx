"use client";

import type { PlanWindow } from "@/app/_domains/voice";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Progress } from "@workspace/ui/components/progress";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { planWindowLabel } from "../../_helpers/plan-window-label";

export function PlanUsagePanel() {
  const trpc = useTRPC();
  const settingsQuery = useQuery(trpc.admin.voice.getSettings.queryOptions());

  return matchQueryStatus(settingsQuery, {
    Loading: (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    ),
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the plan limits</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    Empty: <NothingReported />,
    Success: ({ data: { planUsage, planUsageAt } }) =>
      planUsage && planUsage.windows.length > 0 ? (
        <div className="flex flex-col gap-6">
          {planUsage.windows.map((window) => (
            <PlanWindowRow key={window.name} window={window} />
          ))}
          {planUsageAt && (
            <p className="text-sm text-muted-foreground">
              As of {formatMoment(planUsageAt)}
            </p>
          )}
        </div>
      ) : (
        <NothingReported />
      ),
  });
}

function NothingReported() {
  return (
    <p className="text-sm text-muted-foreground">
      Nothing reported yet. This fills in after the assistant&apos;s first turn.
    </p>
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
