"use client";

import { PlanUsageWindows } from "@/app/_domains/voice/usage/plan-usage-windows";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";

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
        <PlanUsageWindows planUsage={planUsage} reportedAt={planUsageAt} />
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
