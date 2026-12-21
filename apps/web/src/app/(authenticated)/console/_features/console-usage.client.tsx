"use client";

import type { BillingPeriod } from "@/app/_domains/voice/_helpers/billing-periods";
import { formatRinggit } from "@/app/_domains/voice/_helpers/format-usage";
import { TokenUsageBreakdown } from "@/app/_domains/voice/usage/token-usage-breakdown.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { ConsoleError } from "./console-error";
import { ConsoleSkeleton } from "./console-skeleton";
import { DailyCostChart } from "./daily-cost-chart.client";
import { ProjectCards } from "./project-cards.client";

type ConsoleUsageProps = {
  organizationId: string;
  period: BillingPeriod;
};

export function ConsoleUsage({ organizationId, period }: ConsoleUsageProps) {
  const trpc = useTRPC();
  const usageQuery = useQuery(
    trpc.authenticated.console.getUsage.queryOptions(
      {
        organizationId,
        from: period.from,
        to: period.to,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      { placeholderData: keepPreviousData },
    ),
  );

  return matchQueryStatus(usageQuery, {
    Loading: <ConsoleSkeleton />,
    Errored: (error) => <ConsoleError error={error} />,
    Empty: <ConsoleSkeleton />,
    Success: ({ data }) => (
      <>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Estimated AI cost
              </CardTitle>
              <p className="text-3xl font-semibold tabular-nums">
                {formatRinggit(data.usage.cost)}
              </p>
            </CardHeader>
            <CardContent className="min-h-56 flex-1">
              <DailyCostChart days={data.days} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Token usage
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.usage.turns > 0 ? (
                <TokenUsageBreakdown
                  usage={data.usage}
                  usdToMyr={data.usdToMyr}
                />
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No tokens used.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        <ProjectCards projects={data.projects} />
      </>
    ),
  });
}
