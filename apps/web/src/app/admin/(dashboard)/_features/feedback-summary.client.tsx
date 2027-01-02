"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { DashboardPanel } from "../_components/dashboard-panel";
import { FigureUnavailable } from "../_components/figure-unavailable";
import { getDeltaTone } from "@/app/admin/_helpers/get-delta-tone";

export function FeedbackSummary() {
  const trpc = useTRPC();
  const query = useQuery(
    trpc.admin.dashboard.getFeedbackOverview.queryOptions(),
  );

  return (
    <DashboardPanel title="Feedback">
      {matchQueryStatus(query, {
        Loading: <Skeleton className="h-6 w-full max-w-3xl" />,
        Errored: (error) => (
          <FigureUnavailable description={getErrorMessage(error)} />
        ),
        Empty: (
          <FigureUnavailable description="No Feedback figures were returned." />
        ),
        Success: ({ data }) => {
          const { current, previous } = data.received;
          const delta = current - previous;

          return (
            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2 text-base">
              <span>
                <span className="font-semibold tabular-nums">{current}</span>{" "}
                <span className="text-muted-foreground">
                  received in the last 30 days
                </span>{" "}
                <span
                  className={cn("text-sm font-medium", getDeltaTone(delta))}
                  title="vs previous 30 days"
                >
                  {delta > 0 ? "+" : ""}
                  {delta}
                </span>
              </span>
              <Count value={data.pending} label="pending" />
              <Count value={data.rejected} label="rejected" />
              <Count value={data.resolved} label="resolved" />
              <Count value={data.archived} label="archived" />
              <Count value={data.bySource.onWebsites} label="on websites" />
              <Count value={data.bySource.onVideos} label="on videos" />
            </div>
          );
        },
      })}
    </DashboardPanel>
  );
}

type CountProps = {
  value: number;
  label: string;
};

function Count({ value, label }: CountProps) {
  return (
    <span>
      <span className="font-semibold tabular-nums">{value}</span>{" "}
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}
