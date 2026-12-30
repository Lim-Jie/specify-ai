"use client";

import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AlertTriangle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { LinearConnectNotice } from "./linear-connect-notice";
import { LinearConnected } from "./linear-connected.client";
import { LinearNotConnected } from "./linear-not-connected.client";

export function LinearIntegrationSection() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();
  // Where the routes of the round trip to Linear say how it ended.
  const connectError = useSearchParams().get("error");

  const enabled = !!activeOrg?.id;
  const installationQuery = useQuery(
    trpc.authenticated.integrations.linear.getInstallation.queryOptions(
      undefined,
      { enabled },
    ),
  );
  const optionsQuery = useQuery(
    trpc.authenticated.integrations.linear.getConnectOptions.queryOptions(
      undefined,
      { enabled },
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: <LoadFailure />,
    Empty: matchQueryStatus(optionsQuery, {
      Loading: <Skeleton className="h-16 w-full" />,
      Errored: <LoadFailure />,
      Empty: <LoadFailure />,
      Success: ({ data: options }) => (
        <div className="flex flex-col gap-4">
          <LinearConnectNotice error={connectError} />
          <LinearNotConnected options={options} />
        </div>
      ),
    }),
    Success: ({ data: installation }) => (
      <div className="flex flex-col gap-4">
        {installation.healthState === "reconnect_required" && (
          <LinearConnectNotice error={connectError} />
        )}
        <LinearConnected
          installation={installation}
          options={optionsQuery.data}
        />
      </div>
    ),
  });
}

function LoadFailure() {
  return (
    <Empty className="border-none p-4">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <AlertTriangle />
        </EmptyMedia>
        <EmptyTitle>Failed to load integration</EmptyTitle>
        <EmptyDescription>
          An error occurred while loading the Linear integration. Try refreshing
          the page.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
