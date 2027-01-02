"use client";

import {
  SettingsCard,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AgentTokenItem } from "./agent-token-item.client";
import { CreateAgentTokenDialog } from "./create-agent-token-dialog.client";

export function AgentTokensSection() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const tokensQuery = useQuery(
    trpc.authenticated.integrations.agentToken.list.queryOptions(
      { organizationId: activeOrg?.id ?? "" },
      { enabled: !!activeOrg?.id },
    ),
  );

  const hasTokens = (tokensQuery.data?.length ?? 0) > 0;

  return (
    <SettingsSection
      id="api-tokens"
      headingLevel={3}
      title="API tokens"
      description="Tokens that authenticate the Specify MCP server and the REST API."
      action={hasTokens && <CreateAgentTokenDialog />}
    >
      {matchQueryStatus(tokensQuery, {
        Loading: <Skeleton className="h-32 w-full rounded-xl" />,
        Errored: (
          <Alert variant="destructive">
            <AlertTitle>Failed to load tokens</AlertTitle>
            <AlertDescription>
              An error occurred while loading your API tokens. Try refreshing
              the page.
            </AlertDescription>
          </Alert>
        ),
        Empty: (
          <SettingsCard>
            <Empty className="md:p-10">
              <EmptyHeader>
                <EmptyTitle>No API tokens</EmptyTitle>
                <EmptyDescription>
                  Create a token to authenticate the Specify MCP server or the
                  REST API.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <CreateAgentTokenDialog />
              </EmptyContent>
            </Empty>
          </SettingsCard>
        ),
        Success: ({ data: tokens }) => (
          <SettingsCard>
            {tokens.map((token) => (
              <AgentTokenItem key={token.id} token={token} />
            ))}
          </SettingsCard>
        ),
      })}
    </SettingsSection>
  );
}
