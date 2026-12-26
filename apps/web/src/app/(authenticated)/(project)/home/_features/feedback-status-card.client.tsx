"use client";

import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import {
  countByStatus,
  type StatusCount,
} from "@/app/_domains/feedback/_helpers/count-by-status";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { ChartContainer } from "@workspace/ui/components/chart";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { Cell, Pie, PieChart } from "recharts";

type FeedbackStatusCardProps = {
  projectId: string;
};

/** How many Feedback have each Status, without the Archived ones. */
export function FeedbackStatusCard({ projectId }: FeedbackStatusCardProps) {
  const trpc = useTRPC();
  const feedbackQuery = useQuery(
    trpc.authenticated.projects.feedback.list.queryOptions({ projectId }),
  );

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-3">
      <h2 className="px-2 pt-1 text-sm font-medium">Comment status</h2>
      <div className="px-2 pb-2">
        {matchQueryStatus(feedbackQuery, {
          Loading: <Skeleton className="h-40 w-full lg:h-72" />,
          Errored: (error) => (
            <p className="text-sm text-destructive">{getErrorMessage(error)}</p>
          ),
          Empty: <StatusCounts feedback={[]} />,
          Success: ({ data }) => <StatusCounts feedback={data} />,
        })}
      </div>
    </section>
  );
}

type StatusCountsProps = {
  feedback: { status: string }[];
};

function StatusCounts({ feedback }: StatusCountsProps) {
  const counts = countByStatus(feedback, VisibleFeedbackStatusEnum.options);
  const total = counts.reduce((sum, { count }) => sum + count, 0);

  if (total === 0) {
    return <p className="text-sm text-muted-foreground">No comments yet.</p>;
  }

  return (
    // The list goes under the chart where its longest name would break.
    <div className="flex flex-wrap items-center justify-center gap-4">
      <StatusDonut counts={counts} total={total} />
      <ul className="flex min-w-44 flex-1 flex-col gap-2 text-sm">
        {counts.map(({ status, count }) => {
          const { icon: Icon, iconClassName } =
            getFeedbackStatusAppearance(status);
          return (
            <li key={status} className="flex items-center gap-2">
              <Icon
                className={cn("size-4 shrink-0", iconClassName)}
                aria-hidden
              />
              {getFeedbackStatusLabel(status)}
              <span className="ml-auto font-medium tabular-nums">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type StatusDonutProps = {
  counts: StatusCount[];
  total: number;
};

/** The counts are beside it, so it has no tooltip. */
function StatusDonut({ counts, total }: StatusDonutProps) {
  const slices = counts.filter(({ count }) => count > 0);
  return (
    <div className="relative size-28 shrink-0" aria-hidden>
      <ChartContainer config={{}} className="aspect-square size-full">
        <PieChart>
          <Pie
            data={slices}
            dataKey="count"
            nameKey="status"
            innerRadius="66%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            // The gap between slices. A single one is a closed ring.
            stroke={slices.length > 1 ? "var(--card)" : "none"}
            strokeWidth={2}
            isAnimationActive={false}
          >
            {slices.map(({ status }) => (
              <Cell
                key={status}
                className={getFeedbackStatusAppearance(status).iconClassName}
                fill="currentColor"
              />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="text-xl font-semibold tabular-nums">{total}</span>
      </div>
    </div>
  );
}
