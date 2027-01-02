"use client";

import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ServiceLoadFailure } from "../../_components/service-load-failure";
import { JiraConnected } from "./jira-connected.client";
import { JiraNotConnected } from "./jira-not-connected.client";
import { JiraReturnNotice } from "./jira-return-notice.client";
import { JiraSelectSite } from "./jira-select-site.client";

export function JiraIntegrationSection() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const enabled = !!activeOrg?.id;
  const installationQuery = useQuery(
    trpc.authenticated.integrations.jira.getInstallation.queryOptions(
      undefined,
      { enabled },
    ),
  );
  const optionsQuery = useQuery(
    trpc.authenticated.integrations.jira.getConnectionOptions.queryOptions(
      undefined,
      { enabled },
    ),
  );

  return matchQueryStatus(optionsQuery, {
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: <ServiceLoadFailure service="Jira" />,
    // Not asked yet: the active organization is still loading.
    Empty: <Skeleton className="h-16 w-full" />,
    Success: ({ data: options }) =>
      matchQueryStatus(installationQuery, {
        Loading: <Skeleton className="h-16 w-full" />,
        Errored: <ServiceLoadFailure service="Jira" />,
        Empty: (
          <div className="flex flex-col gap-4">
            <JiraReturnNotice />
            <JiraNotConnected options={options} />
          </div>
        ),
        Success: ({ data: installation }) => {
          if (installation.healthState === "pending_site_selection") {
            return <JiraSelectSite />;
          }
          return (
            <div className="flex flex-col gap-4">
              {installation.healthState !== "connected" && <JiraReturnNotice />}
              <JiraConnected installation={installation} options={options} />
            </div>
          );
        },
      }),
  });
}
