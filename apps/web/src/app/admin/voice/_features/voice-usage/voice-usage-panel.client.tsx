"use client";

import { SettingsSection } from "@/app/(authenticated)/_components/settings-section";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
    <SettingsSection
      title="Usage and speed"
      description="API price is what the same turns would cost on an API key. It is not money spent, and a plus sign marks a sum without the turns whose price is not known. Days are in UTC."
      action={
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
      }
    >
      {matchQueryStatus(usageQuery, {
        Loading: (
          <div className="flex flex-col gap-10 pt-4">
            <UsageBlockSkeleton />
            <UsageBlockSkeleton />
          </div>
        ),
        Errored: (error) => (
          <Empty className="rounded-xl border">
            <EmptyHeader>
              <EmptyTitle>Failed to load usage</EmptyTitle>
              <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Empty: (
          <Empty className="rounded-xl border">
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
          <div className="flex flex-col gap-10 pt-4">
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
    </SettingsSection>
  );
}

type UsageBlockProps = {
  title: string;
  description: string;
  children: React.ReactNode;
};

function UsageBlock({ title, description, children }: UsageBlockProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex max-w-2xl flex-col gap-1">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-base text-muted-foreground">{description}</p>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        {children}
      </div>
    </section>
  );
}

function UsageBlockSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}
