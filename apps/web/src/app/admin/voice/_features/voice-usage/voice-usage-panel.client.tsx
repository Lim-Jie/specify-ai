"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@workspace/ui/components/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { useState } from "react";
import type { UsagePeriod } from "../../_helpers/usage-periods";
import { ModelPerformanceTable } from "./model-performance-table.client";
import { VoiceUsageTable } from "./voice-usage-table.client";

export function VoiceUsagePanel() {
  const trpc = useTRPC();
  const [period, setPeriod] = useState<UsagePeriod>("7d");
  const usageQuery = useQuery({
    ...trpc.admin.voice.getUsage.queryOptions({ period }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            Usage and speed
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            API price is what the same turns would cost on an API key. It is not
            money spent, and a plus sign marks a sum without the turns whose
            price is not known. Days are in UTC.
          </p>
        </div>
        <Tabs
          value={period}
          onValueChange={(next) => setPeriod(next as UsagePeriod)}
        >
          <TabsList>
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="7d">7 days</TabsTrigger>
            <TabsTrigger value="30d">30 days</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <Card>
        <CardContent>
          {matchQueryStatus(usageQuery, {
            Loading: (
              <div className="flex flex-col gap-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ),
            Errored: (error) => (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>Failed to load usage</EmptyTitle>
                  <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ),
            Empty: (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No conversations</EmptyTitle>
                  <EmptyDescription>
                    Nobody talked to the assistant in this period.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ),
            dataKey: "projects",
            Success: ({ data }) => (
              <div className="flex flex-col gap-10">
                <UsageBlock
                  title="By model"
                  description="Typical times: half of the turns were faster. Slowest 10% is when one answer in ten starts later. Switch the model in the assistant's panel, or above for everyone."
                >
                  <ModelPerformanceTable models={data.models} />
                </UsageBlock>
                <UsageBlock
                  title="By project"
                  description="What each project used of the plan."
                >
                  <VoiceUsageTable usage={data} />
                </UsageBlock>
              </div>
            ),
          })}
        </CardContent>
      </Card>
    </div>
  );
}

type UsageBlockProps = {
  title: string;
  description: string;
  children: React.ReactNode;
};

function UsageBlock({ title, description, children }: UsageBlockProps) {
  return (
    <section>
      <h3 className="font-semibold text-foreground">{title}</h3>
      <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">
        {description}
      </p>
      {children}
    </section>
  );
}
