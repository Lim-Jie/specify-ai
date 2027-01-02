"use client";

import type { GetProjectUsageOutput } from "@/app/(authenticated)/(project)/home/_services/get-project-usage";
import { BillingPeriodSelect } from "@/app/_domains/voice/usage/billing-period-select.client";
import { ModelUsageTable } from "@/app/_domains/voice/usage/model-usage-table";
import { useBillingPeriod } from "@/app/_domains/voice/usage/use-billing-period";
import { useUsageSettings } from "@/app/_domains/voice/usage/use-usage-settings";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { TokensPerDayChart } from "./tokens-per-day-chart.client";

type ProjectUsageCardProps = {
  projectId: string;
};

export function ProjectUsageCard({ projectId }: ProjectUsageCardProps) {
  const settingsQuery = useUsageSettings();

  return matchQueryStatus(settingsQuery, {
    Loading: <UsageCard>{LOADING}</UsageCard>,
    Errored: (error) => (
      <UsageCard>
        <UsageError error={error} />
      </UsageCard>
    ),
    Empty: <UsageCard>{LOADING}</UsageCard>,
    Success: ({ data: settings }) => (
      <MonthlyUsage projectId={projectId} settings={settings} />
    ),
  });
}

type MonthlyUsageProps = {
  projectId: string;
  settings: Parameters<typeof useBillingPeriod>[0];
};

function MonthlyUsage({ projectId, settings }: MonthlyUsageProps) {
  const trpc = useTRPC();
  const { periods, period, setPeriod } = useBillingPeriod(settings);
  const usageQuery = useQuery(
    trpc.authenticated.projects.getUsage.queryOptions(
      {
        projectId,
        from: period.from,
        to: period.to,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      { placeholderData: keepPreviousData },
    ),
  );

  return (
    <UsageCard
      action={
        <BillingPeriodSelect
          periods={periods}
          value={period}
          onChange={setPeriod}
        />
      }
    >
      {matchQueryStatus(usageQuery, {
        Loading: LOADING,
        Errored: (error) => <UsageError error={error} />,
        Empty: <NoUsage />,
        Success: ({ data }) =>
          data.usage.turns === 0 ? <NoUsage /> : <UsageChart data={data} />,
      })}
    </UsageCard>
  );
}

type UsageChartProps = {
  data: GetProjectUsageOutput;
};

function UsageChart({ data: { usage, days } }: UsageChartProps) {
  return (
    <div className="flex flex-col gap-8">
      <TokensPerDayChart days={days} />
      <ModelUsageTable models={usage.models} />
    </div>
  );
}

type UsageCardProps = {
  action?: React.ReactNode;
  children: React.ReactNode;
};

function UsageCard({ action, children }: UsageCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Token usage</CardTitle>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const LOADING = <Skeleton className="h-70 w-full" />;

type UsageErrorProps = {
  error: unknown;
};

function UsageError({ error }: UsageErrorProps) {
  return (
    <p className="py-10 text-center text-base text-destructive">
      {getErrorMessage(error)}
    </p>
  );
}

function NoUsage() {
  return (
    <p className="py-10 text-center text-base text-muted-foreground">
      No tokens used.
    </p>
  );
}
