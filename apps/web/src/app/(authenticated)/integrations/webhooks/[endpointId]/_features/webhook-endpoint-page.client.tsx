"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardPageHeader } from "@/app/_components/dashboard/dashboard-page-header";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import Link from "next/link";
import { getWebhookActionUnavailableReason } from "../_helpers/get-webhook-action-unavailable-reason";
import { WebhookDeliveriesTab } from "./webhook-deliveries-tab.client";
import { WebhookEndpointHeader } from "./webhook-endpoint-header.client";
import { WebhookEndpointSettings } from "./webhook-endpoint-settings.client";

type WebhookEndpointPageProps = {
  endpointId: string;
};

export function WebhookEndpointPage({ endpointId }: WebhookEndpointPageProps) {
  const trpc = useTRPC();

  const endpointQuery = useQuery(
    trpc.authenticated.integrations.webhookEndpoint.get.queryOptions(
      { endpointId },
      // A refusal or a missing endpoint stays so: no point retrying.
      { retry: false },
    ),
  );
  const errorCode = endpointQuery.error?.data?.code;

  return (
    <DashboardPageContent
      width="settings"
      breadcrumbs={[
        { label: "Integrations", link: "/integrations" },
        { label: "Webhooks", link: "/integrations" },
        { label: endpointQuery.data?.url ?? "Endpoint" },
      ]}
    >
      {matchQueryStatus(endpointQuery, {
        Loading: (
          <>
            {/* The height of the heading and of the line below it. */}
            <div className="mb-7 flex flex-col gap-1.5">
              <Skeleton className="h-8 w-96 max-w-full md:h-9" />
              <Skeleton className="h-6 w-64 max-w-full" />
            </div>
            <Skeleton className="mb-6 h-10 w-44" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </>
        ),
        Errored: (error) => {
          if (errorCode === "NOT_FOUND") return <EndpointNotFound />;
          return (
            <>
              <DashboardPageHeader title="Webhook endpoint" />
              <Alert variant="destructive">
                <AlertTitle>
                  {errorCode === "FORBIDDEN"
                    ? "You cannot view this endpoint"
                    : "Failed to load endpoint"}
                </AlertTitle>
                <AlertDescription>
                  {errorCode === "FORBIDDEN"
                    ? "Only owners and admins of the organization manage webhook endpoints."
                    : getErrorMessage(error)}
                </AlertDescription>
              </Alert>
            </>
          );
        },
        Empty: <EndpointNotFound />,
        Success: ({ data: endpoint }) => (
          <>
            <WebhookEndpointHeader endpoint={endpoint} />
            <Tabs defaultValue="deliveries" className="gap-6">
              <TabsList>
                <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>
              <TabsContent value="deliveries">
                <WebhookDeliveriesTab
                  endpointId={endpoint.id}
                  eventTypes={endpoint.eventTypes}
                  actionUnavailableReason={getWebhookActionUnavailableReason(
                    endpoint,
                  )}
                />
              </TabsContent>
              <TabsContent value="settings">
                <WebhookEndpointSettings endpoint={endpoint} />
              </TabsContent>
            </Tabs>
          </>
        ),
      })}
    </DashboardPageContent>
  );
}

function EndpointNotFound() {
  return (
    <>
      <DashboardPageHeader title="Webhook endpoint" />
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Endpoint not found</EmptyTitle>
          <EmptyDescription>
            This webhook endpoint does not exist or was deleted.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" asChild>
            <Link href="/integrations">Back to Integrations</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </>
  );
}
