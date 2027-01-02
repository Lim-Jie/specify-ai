"use client";

import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ServiceLoadFailure } from "../../_components/service-load-failure";
import { TrelloConnected } from "./trello-connected.client";
import { TrelloNotConnected } from "./trello-not-connected.client";

type TrelloIntegrationSectionProps = {
  consentCancelled: boolean;
};

export function TrelloIntegrationSection({
  consentCancelled,
}: TrelloIntegrationSectionProps) {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const installationQuery = useQuery(
    trpc.authenticated.integrations.trello.getInstallation.queryOptions(
      undefined,
      {
        enabled: !!activeOrg?.id,
        // Linking a project elsewhere changes what this section says is next.
        refetchOnMount: "always",
      },
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: <ServiceLoadFailure service="Trello" />,
    Empty: <TrelloNotConnected consentCancelled={consentCancelled} />,
    Success: ({ data: installation }) => (
      <TrelloConnected installation={installation} />
    ),
  });
}
