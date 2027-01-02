"use client";

import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ServiceLoadFailure } from "../../_components/service-load-failure";
import { GitHubConnected } from "./github-connected.client";
import { GitHubNotConnected } from "./github-not-connected.client";
import { GitHubReturnNotice } from "./github-return-notice";

type GitHubIntegrationSectionProps = {
  /** How the round trip to GitHub that led here ended. */
  outcome: string | undefined;
};

export function GitHubIntegrationSection({
  outcome,
}: GitHubIntegrationSectionProps) {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  // Fresh or not, both are read again when the person comes back from GitHub in
  // another tab.
  const options = {
    enabled: !!activeOrg?.id,
    refetchOnWindowFocus: "always",
  } as const;
  const installationQuery = useQuery(
    trpc.authenticated.integrations.github.getInstallation.queryOptions(
      undefined,
      options,
    ),
  );
  const statusQuery = useQuery(
    trpc.authenticated.integrations.github.getAppStatus.queryOptions(
      undefined,
      options,
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: <ServiceLoadFailure service="GitHub" />,
    Empty: matchQueryStatus(statusQuery, {
      Loading: <Skeleton className="h-16 w-full" />,
      Errored: <ServiceLoadFailure service="GitHub" />,
      Empty: <ServiceLoadFailure service="GitHub" />,
      Success: ({ data: status }) => (
        <div className="flex flex-col gap-4">
          <GitHubReturnNotice outcome={outcome} />
          <GitHubNotConnected status={status} />
        </div>
      ),
    }),
    Success: ({ data: installation }) => (
      <GitHubConnected
        installation={installation}
        // Unknown is not said to be off.
        receivesUpdates={statusQuery.data?.receivesUpdates ?? true}
      />
    ),
  });
}
