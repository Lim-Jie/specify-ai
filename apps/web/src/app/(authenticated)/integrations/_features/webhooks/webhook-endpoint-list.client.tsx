"use client";

import {
  SettingsCard,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import type { ListWebhookEndpointsOutput } from "@/app/_domains/webhooks/_services/list-webhook-endpoints";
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
import { CreateWebhookEndpointDialog } from "./create-webhook-endpoint-dialog.client";
import { WebhookEndpointListNote } from "./webhook-endpoint-list-note";
import { WebhookEndpointRow } from "./webhook-endpoint-row.client";

export function WebhookEndpointList() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const endpointsQuery = useQuery(
    trpc.authenticated.integrations.webhookEndpoint.list.queryOptions(
      { organizationId: activeOrg?.id ?? "" },
      { enabled: !!activeOrg?.id },
    ),
  );
  const list = endpointsQuery.data;
  const hasEndpoints = list !== undefined && list.endpoints.length > 0;

  return (
    <SettingsSection
      id="webhooks"
      headingLevel={3}
      title="Webhooks"
      description="Send a signed request to your own endpoint when feedback is submitted or its status changes. To read or update feedback in return, use the REST API with an API token."
      // The empty state has the button itself.
      action={hasEndpoints && <AddEndpoint list={list} />}
    >
      {matchQueryStatus(endpointsQuery, {
        Loading: <Skeleton className="h-32 w-full rounded-xl" />,
        Errored: (
          <Alert variant="destructive">
            <AlertTitle>Failed to load webhook endpoints</AlertTitle>
            <AlertDescription>
              An error occurred while loading your webhook endpoints. Try
              refreshing the page.
            </AlertDescription>
          </Alert>
        ),
        Empty: <NoWebhookEndpoints />,
        Success: ({ data }) =>
          data.endpoints.length === 0 ? (
            <NoWebhookEndpoints list={data} />
          ) : (
            <>
              {!data.hasWebhooksFeature && (
                <Alert>
                  <AlertTitle>
                    These endpoints receive nothing on this plan.
                  </AlertTitle>
                  <AlertDescription>
                    They are kept as they are, and receive events again once the
                    plan includes webhooks.
                  </AlertDescription>
                </Alert>
              )}
              <SettingsCard>
                {data.endpoints.map((endpoint) => (
                  <WebhookEndpointRow key={endpoint.id} endpoint={endpoint} />
                ))}
              </SettingsCard>
              <WebhookEndpointListNote list={data} />
            </>
          ),
      })}
    </SettingsSection>
  );
}

type WebhookEndpointListProps = {
  list: ListWebhookEndpointsOutput;
};

/** Absent without the Plan or the key, when a note says what is missing. */
function AddEndpoint({ list }: WebhookEndpointListProps) {
  if (!list.hasWebhooksFeature || !list.isConfigured) return null;
  return <CreateWebhookEndpointDialog disabled={!list.canAddEndpoint} />;
}

function NoWebhookEndpoints({ list }: Partial<WebhookEndpointListProps>) {
  return (
    <SettingsCard>
      <Empty className="md:p-10">
        <EmptyHeader>
          <EmptyTitle>No webhook endpoints</EmptyTitle>
          <EmptyDescription>
            An endpoint is notified when feedback is submitted or its status
            changes.
          </EmptyDescription>
        </EmptyHeader>
        {list && (
          <EmptyContent>
            <AddEndpoint list={list} />
            <WebhookEndpointListNote list={list} />
          </EmptyContent>
        )}
      </Empty>
    </SettingsCard>
  );
}
