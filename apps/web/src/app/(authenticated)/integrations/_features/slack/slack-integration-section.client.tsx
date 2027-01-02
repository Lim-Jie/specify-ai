"use client";

import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ServiceLoadFailure } from "../../_components/service-load-failure";
import { SlackConnected } from "./slack-connected.client";
import { SlackNotConnected } from "./slack-not-connected.client";
import { SlackReconnect } from "./slack-reconnect.client";

export function SlackIntegrationSection() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const options = { enabled: !!activeOrg?.id };
  const installationQuery = useQuery(
    trpc.authenticated.integrations.slack.getInstallation.queryOptions(
      undefined,
      options,
    ),
  );
  const setUpQuery = useQuery(
    trpc.authenticated.integrations.slack.getSetUp.queryOptions(
      undefined,
      options,
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: <ServiceLoadFailure service="Slack" />,
    Empty: matchQueryStatus(setUpQuery, {
      Loading: <Skeleton className="h-64 w-full" />,
      Errored: <ServiceLoadFailure service="Slack" />,
      Empty: <ServiceLoadFailure service="Slack" />,
      Success: ({ data: setUp }) => <SlackNotConnected setUp={setUp} />,
    }),
    Success: ({ data: installation }) => (
      <SlackConnected installation={installation}>
        {installation.needsReconnect
          ? matchQueryStatus(setUpQuery, {
              Loading: <Skeleton className="h-64 w-full" />,
              Errored: <ServiceLoadFailure service="Slack" />,
              Empty: <ServiceLoadFailure service="Slack" />,
              Success: ({ data: setUp }) => (
                <SlackReconnect installation={installation} setUp={setUp} />
              ),
            })
          : null}
      </SlackConnected>
    ),
  });
}
