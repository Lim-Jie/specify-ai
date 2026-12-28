"use client";

import { getModelLabel } from "@/app/_domains/voice/_helpers/claude-models";
import { formatUsd } from "@/app/_domains/voice/_helpers/format-usage";
import type { TokenUsageSummary } from "@/app/_domains/voice/_helpers/summarize-token-usage";
import { useNow } from "@/app/_hooks/use-now";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { ClaudeIcon } from "@workspace/ui/components/icons/claude-icon";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group";
import Link from "next/link";
import { useState } from "react";
import { getLastDaysPeriod } from "../_helpers/get-last-days-period";

type UsageRange = {
  label: string;
  days: number;
};

const TODAY: UsageRange = { label: "Today", days: 1 };
const PAST_WEEK: UsageRange = { label: "Past 7 days", days: 7 };

type RecentUsageCardProps = {
  projectId: string;
};

/** What the Project cost lately, in all and per model. The rest is on Usage. */
export function RecentUsageCard({ projectId }: RecentUsageCardProps) {
  const [range, setRange] = useState(PAST_WEEK);
  // Both are read at once, so the toggle never waits.
  const todayQuery = useRecentUsage(projectId, TODAY);
  const pastWeekQuery = useRecentUsage(projectId, PAST_WEEK);

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-3">
      <div className="flex items-center justify-between gap-2 px-2">
        <h2 className="text-sm font-medium">Token usage</h2>
        <UsageRangeToggle value={range} onChange={setRange} />
      </div>
      {matchQueryStatus(range === TODAY ? todayQuery : pastWeekQuery, {
        Loading: LOADING,
        Errored: (error) => (
          <p className="px-2 text-sm text-destructive">
            {getErrorMessage(error)}
          </p>
        ),
        Empty: LOADING,
        Success: ({ data }) => (
          <UsageCosts usage={data.usage} rangeLabel={range.label} />
        ),
      })}
      <Button asChild variant="outline" size="sm" className="mx-2 mb-2">
        <Link href="/usage">View usage</Link>
      </Button>
    </section>
  );
}

function useRecentUsage(projectId: string, { days }: UsageRange) {
  const trpc = useTRPC();
  const now = useNow();
  return useQuery(
    trpc.authenticated.projects.getUsage.queryOptions(
      {
        projectId,
        ...getLastDaysPeriod(days, new Date(now)),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      // At midnight the days move on: the numbers stay until the new ones come.
      { placeholderData: keepPreviousData },
    ),
  );
}

type UsageRangeToggleProps = {
  value: UsageRange;
  onChange: (range: UsageRange) => void;
};

function UsageRangeToggle({ value, onChange }: UsageRangeToggleProps) {
  return (
    <ToggleGroup
      type="single"
      aria-label="Period"
      value={value.label}
      onValueChange={(label) => {
        // Empty when the one in use is pressed again, which changes nothing.
        const next = [TODAY, PAST_WEEK].find((range) => range.label === label);
        if (next) onChange(next);
      }}
      spacing={0.5}
      className="border bg-muted p-0.5"
    >
      {[TODAY, PAST_WEEK].map(({ label }) => (
        <ToggleGroupItem
          key={label}
          value={label}
          className="h-6 min-w-0 cursor-pointer rounded-sm px-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs dark:data-[state=on]:bg-input"
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

type UsageCostsProps = {
  usage: TokenUsageSummary;
  rangeLabel: string;
};

function UsageCosts({ usage, rangeLabel }: UsageCostsProps) {
  return (
    <>
      <p className="flex flex-col gap-1 px-2">
        <span className="text-2xl font-semibold tabular-nums">
          <span className="sr-only">Total cost: </span>
          {formatUsd(usage.cost)}
        </span>
        <span className="text-xs text-muted-foreground">{rangeLabel}</span>
      </p>
      <div className="border-t px-2 pt-3 pb-1 text-sm">
        {usage.turns === 0 ? (
          <p className="text-muted-foreground">No tokens used.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {usage.models.map(({ model, cost }) => (
              <li key={model} className="flex items-center gap-2">
                <ClaudeIcon className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 break-words">
                  {getModelLabel(model)}
                </span>
                <span className="ml-auto tabular-nums">{formatUsd(cost)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

// As tall as the numbers it stands for, with three models.
const LOADING = (
  <>
    <div className="flex flex-col gap-1 px-2">
      <Skeleton className="h-8 w-24" />
      <Skeleton className="h-4 w-16" />
    </div>
    <div className="flex flex-col gap-2 border-t px-2 pt-3 pb-1">
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-full" />
    </div>
  </>
);
