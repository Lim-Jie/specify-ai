"use client";

import type { BillingPeriod } from "@/app/_domains/voice/_helpers/billing-periods";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { ChartColumn } from "lucide-react";
import type { ReactNode } from "react";
import type { GetUsageLimitsOutput } from "../_services/get-usage-limits";
import { DailyCostChart } from "./daily-cost-chart.client";
import { ModelsTable } from "./models-table";
import { ProjectsTable } from "./projects-table.client";
import { UsageError } from "./usage-error";
import { UsageFigures } from "./usage-figures";
import { UsageOverviewSkeleton } from "./usage-skeleton";

type UsageOverviewProps = {
  organizationId: string;
  period: BillingPeriod;
  isCurrentMonth: boolean;
  /** Null for a past month, which no limit caps. */
  limits: GetUsageLimitsOutput | null;
};

export function UsageOverview({
  organizationId,
  period,
  isCurrentMonth,
  limits,
}: UsageOverviewProps) {
  const trpc = useTRPC();
  const overviewQuery = useQuery(
    trpc.authenticated.usage.getOverview.queryOptions(
      {
        organizationId,
        from: period.from,
        to: period.to,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      { placeholderData: keepPreviousData },
    ),
  );

  return matchQueryStatus(overviewQuery, {
    Loading: <UsageOverviewSkeleton />,
    Errored: (error) => <UsageError error={error} />,
    Empty: <UsageOverviewSkeleton />,
    Success: ({ data }) => (
      <>
        <UsageFigures usage={data.usage} limits={limits} />
        {data.usage.turns > 0 ? (
          <>
            <UsageSection title="Cost per day">
              <div className="h-56">
                <DailyCostChart days={data.days} />
              </div>
            </UsageSection>
            <UsageSection title="Models">
              <ModelsTable models={data.usage.models} />
            </UsageSection>
            <UsageSection title="Projects">
              <ProjectsTable projects={data.projects} />
            </UsageSection>
          </>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ChartColumn />
              </EmptyMedia>
              <EmptyTitle>No usage in this billing month</EmptyTitle>
              {isCurrentMonth && (
                <EmptyDescription>
                  Usage starts with the voice assistant&apos;s first answer.
                </EmptyDescription>
              )}
            </EmptyHeader>
          </Empty>
        )}
      </>
    ),
  });
}

type UsageSectionProps = {
  title: string;
  children: ReactNode;
};

function UsageSection({ title, children }: UsageSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}
