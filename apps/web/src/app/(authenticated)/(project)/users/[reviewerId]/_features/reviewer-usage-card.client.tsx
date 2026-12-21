"use client";

import {
  type BillingPeriod,
  listBillingPeriods,
} from "@/app/_domains/voice/_helpers/billing-periods";
import { BillingPeriodSelect } from "@/app/_domains/voice/usage/billing-period-select.client";
import { TokenUsageBreakdown } from "@/app/_domains/voice/usage/token-usage-breakdown.client";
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
import { useState } from "react";

type ReviewerUsageCardProps = {
  reviewerId: string;
};

export function ReviewerUsageCard({ reviewerId }: ReviewerUsageCardProps) {
  const trpc = useTRPC();
  const { data: settings } = useUsageSettings();
  const [period, setPeriod] = useState<BillingPeriod | null>(null);

  const usageQuery = useQuery(
    trpc.authenticated.projects.reviewer.getUsage.queryOptions(
      { reviewerId, period },
      { placeholderData: keepPreviousData },
    ),
  );

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>Token usage</CardTitle>
        {settings && (
          <CardAction>
            <BillingPeriodSelect
              periods={listBillingPeriods({
                startsAt: settings.billingStartsAt,
                firstUsageAt: settings.firstUsageAt,
                now: new Date(),
              })}
              value={period}
              onChange={setPeriod}
              hasAllTime
            />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {matchQueryStatus(usageQuery, {
          Loading: <Skeleton className="h-40 w-full" />,
          Errored: (error) => (
            <p className="py-8 text-center text-sm text-destructive">
              {getErrorMessage(error)}
            </p>
          ),
          Empty: <NoUsage />,
          Success: ({ data }) =>
            data.usage.turns === 0 ? (
              <NoUsage />
            ) : (
              <TokenUsageBreakdown
                usage={data.usage}
                usdToMyr={data.usdToMyr}
              />
            ),
        })}
      </CardContent>
    </Card>
  );
}

function NoUsage() {
  return (
    <p className="py-8 text-center text-sm text-muted-foreground">
      No tokens used.
    </p>
  );
}
