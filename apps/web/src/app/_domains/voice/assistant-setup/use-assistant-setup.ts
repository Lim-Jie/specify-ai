"use client";

import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";

/** What the active Organization's assistant runs on and listens with. */
export function useAssistantSetup() {
  const trpc = useTRPC();
  const { data: organization } = useActiveOrganization();
  const setupQuery = useQuery(
    trpc.authenticated.integrations.assistant.getSetup.queryOptions(
      { organizationId: organization?.id ?? "" },
      { enabled: Boolean(organization) },
    ),
  );

  return { organization, setupQuery };
}

/** Reads again what a change to a connection can have changed. */
export function useRefreshAssistantSetup() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries(
      trpc.authenticated.integrations.assistant.pathFilter(),
    );
}
