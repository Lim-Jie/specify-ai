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
import type { ReactNode } from "react";

export function PlanUsagePanel() {
  const trpc = useTRPC();
  const settingsQuery = useQuery(trpc.admin.voice.getSettings.queryOptions());

  return matchQueryStatus(settingsQuery, {
    Loading: (
      <PlanUsageFrame>
        <div className="flex flex-col gap-5">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </PlanUsageFrame>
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
        <PlanUsageFrame>
          <PlanUsageWindows planUsage={planUsage} reportedAt={planUsageAt} />
        </PlanUsageFrame>
      ) : (
        <NothingReported />
      ),
  });
}

function NothingReported() {
  return (
    <PlanUsageFrame>
      <p className="text-base text-muted-foreground">
        Nothing reported yet. This fills in after the assistant&apos;s first
        turn.
      </p>
    </PlanUsageFrame>
  );
}

type PlanUsageFrameProps = {
  children: ReactNode;
};

function PlanUsageFrame({ children }: PlanUsageFrameProps) {
  return <div className="rounded-xl border bg-card p-6">{children}</div>;
}
