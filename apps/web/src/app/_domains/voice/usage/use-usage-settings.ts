import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";

/** How the active Organization reads its usage: its billing month and rate. */
export function useUsageSettings() {
  const trpc = useTRPC();
  const { data: organization } = useActiveOrganization();
  return useQuery(
    trpc.authenticated.console.getSettings.queryOptions(
      { organizationId: organization?.id ?? "" },
      { enabled: !!organization },
    ),
  );
}
