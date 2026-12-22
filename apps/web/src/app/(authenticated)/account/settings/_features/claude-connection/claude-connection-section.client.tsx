"use client";

import { DashboardSection } from "@/app/(authenticated)/_features/dashboard/dashboard-section";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ApiKeyConnection } from "./api-key-connection.client";
import { ClaudeSubscriptionConnection } from "./claude-subscription-connection.client";
import { NoApiKeyConnection } from "./no-api-key-connection.client";

// The developer guides link here, as /account/settings#claude-connection.
const ANCHOR = "claude-connection";

/** What the active Organization's voice assistant runs on. */
export function ClaudeConnectionSection() {
  const { data: organization } = useActiveOrganization();

  return (
    <DashboardSection
      id={ANCHOR}
      title="Claude connection"
      description={
        organization &&
        `What the voice assistant runs on in ${organization.name}.`
      }
      cardTitle="Claude connection"
      cardClassName="lg:max-w-md"
    >
      {organization ? (
        <ClaudeConnection
          // Another Organization has a connection of its own.
          key={organization.id}
          organizationId={organization.id}
          organizationName={organization.name}
        />
      ) : (
        <ClaudeConnectionSkeleton />
      )}
    </DashboardSection>
  );
}

type ClaudeConnectionProps = {
  organizationId: string;
  organizationName: string;
};

function ClaudeConnection({
  organizationId,
  organizationName,
}: ClaudeConnectionProps) {
  const trpc = useTRPC();
  const connectionQuery = useQuery(
    trpc.authenticated.account.claudeConnection.get.queryOptions({
      organizationId,
    }),
  );

  return matchQueryStatus(connectionQuery, {
    Loading: <ClaudeConnectionSkeleton />,
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the Claude connection</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    Empty: (
      <Alert>
        <AlertDescription>
          The Claude connection is unavailable.
        </AlertDescription>
      </Alert>
    ),
    Success: ({ data: connection }) => {
      const common = { organizationId, organizationName, connection };
      // An API key always comes before the subscription.
      if (connection.apiKey) {
        return <ApiKeyConnection {...common} apiKey={connection.apiKey} />;
      }
      if (connection.claudeSubscription?.isRemoved === false) {
        return (
          <ClaudeSubscriptionConnection
            {...common}
            subscription={connection.claudeSubscription}
            isChecking={connectionQuery.isFetching}
            onCheckAgain={() => void connectionQuery.refetch()}
          />
        );
      }
      return <NoApiKeyConnection {...common} />;
    },
  });
}

function ClaudeConnectionSkeleton() {
  return (
    <div className="flex items-start gap-4">
      <Skeleton className="size-8 rounded-sm" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-56" />
      </div>
    </div>
  );
}
