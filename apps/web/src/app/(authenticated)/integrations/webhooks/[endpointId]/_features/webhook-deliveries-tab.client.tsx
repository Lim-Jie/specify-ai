"use client";

import { WEBHOOK_DELIVERY_RETENTION_DAYS } from "@/app/_domains/webhooks/_helpers/webhook-limits";
import type { ListWebhookDeliveriesOutput } from "@/app/_domains/webhooks/_services/list-webhook-deliveries";
import type { WebhookEventType } from "@/app/_domains/webhooks/_types/webhook-event-type";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Badge } from "@workspace/ui/components/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ChevronRight, RefreshCw } from "lucide-react";
import { Fragment, useState } from "react";
import { WebhookDeliveryDetail } from "./webhook-delivery-detail.client";
import { WebhookDeliveryResponse } from "../../../_features/webhooks/webhook-delivery-response";
import { WebhookDeliveryStatusLabel } from "./webhook-delivery-status";
import {
  SendWebhookTestEventButton,
  SendWebhookTestEventDialog,
} from "./send-webhook-test-event-dialog.client";

type WebhookDeliveriesTabProps = {
  endpointId: string;
  /** The types the endpoint is registered for, to preselect the test event's. */
  eventTypes: WebhookEventType[];
  /** Why the endpoint's actions are unavailable (Plan, encryption key), null when they are not. */
  actionUnavailableReason: string | null;
};

/** The Delivery log of an endpoint, newest first, a page at a time. */
export function WebhookDeliveriesTab({
  endpointId,
  eventTypes,
  actionUnavailableReason,
}: WebhookDeliveriesTabProps) {
  const trpc = useTRPC();
  const [isTestEventOpen, setTestEventOpen] = useState(false);

  const deliveriesQuery = useInfiniteQuery(
    trpc.authenticated.integrations.webhookEndpoint.listDeliveries.infiniteQueryOptions(
      { endpointId },
      { getNextPageParam: (page) => page.nextCursor },
    ),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Deliveries are kept for {WEBHOOK_DELIVERY_RETENTION_DAYS} days.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void deliveriesQuery.refetch()}
          disabled={deliveriesQuery.isFetching}
        >
          <RefreshCw
            className={cn(deliveriesQuery.isRefetching && "animate-spin")}
          />
          Refresh
        </Button>
      </div>

      {matchQueryStatus(deliveriesQuery, {
        Loading: (
          <div className="flex flex-col divide-y rounded-xl border bg-card">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex h-12 items-center px-5">
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        ),
        Errored: (error) => (
          <Alert variant="destructive">
            <AlertTitle>Failed to load deliveries</AlertTitle>
            <AlertDescription>{getErrorMessage(error)}</AlertDescription>
          </Alert>
        ),
        // The pages are never empty themselves: emptiness is read from the
        // Deliveries they hold.
        Success: ({ data }) => {
          const deliveries = data?.pages.flatMap((page) => page.items) ?? [];
          return deliveries.length > 0 ? (
            <DeliveriesTable
              endpointId={endpointId}
              deliveries={deliveries}
              actionUnavailableReason={actionUnavailableReason}
            />
          ) : (
            <NoDeliveries
              actionUnavailableReason={actionUnavailableReason}
              onSendTestEvent={() => setTestEventOpen(true)}
            />
          );
        },
      })}

      {deliveriesQuery.hasNextPage && (
        <Button
          variant="outline"
          className="self-center"
          onClick={() => void deliveriesQuery.fetchNextPage()}
          disabled={deliveriesQuery.isFetchingNextPage}
        >
          {deliveriesQuery.isFetchingNextPage ? "Loading" : "Load more"}
        </Button>
      )}

      {/* Outside the empty state, which the refetch after a send replaces. */}
      <SendWebhookTestEventDialog
        endpointId={endpointId}
        eventTypes={eventTypes}
        open={isTestEventOpen}
        onOpenChange={setTestEventOpen}
      />
    </div>
  );
}

type NoDeliveriesProps = {
  actionUnavailableReason: string | null;
  onSendTestEvent: () => void;
};

function NoDeliveries({
  actionUnavailableReason,
  onSendTestEvent,
}: NoDeliveriesProps) {
  return (
    <Empty className="border md:p-12">
      <EmptyHeader>
        <EmptyTitle>No deliveries yet</EmptyTitle>
        <EmptyDescription>
          A delivery appears here each time a subscribed event occurs. Send a
          test event to check your endpoint now.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <SendWebhookTestEventButton
          variant="default"
          unavailableReason={actionUnavailableReason}
          onClick={onSendTestEvent}
        />
      </EmptyContent>
    </Empty>
  );
}

type DeliveriesTableProps = {
  endpointId: string;
  actionUnavailableReason: string | null;
  deliveries: ListWebhookDeliveriesOutput["items"];
};

function DeliveriesTable({
  endpointId,
  deliveries,
  actionUnavailableReason,
}: DeliveriesTableProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="@container overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10" />
            <TableHead>Status</TableHead>
            <TableHead>Event</TableHead>
            <TableHead>Last response</TableHead>
            <TableHead>Attempts</TableHead>
            <TableHead className="text-right">Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {deliveries.map((delivery) => {
            const isOpen = delivery.id === openId;
            return (
              <Fragment key={delivery.id}>
                <TableRow
                  className="cursor-pointer"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : delivery.id)}
                >
                  <TableCell>
                    <ChevronRight
                      className={cn(
                        "size-4 text-muted-foreground transition-transform",
                        isOpen && "rotate-90",
                      )}
                    />
                  </TableCell>
                  <TableCell>
                    <WebhookDeliveryStatusLabel status={delivery.status} />
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <code className="font-mono text-sm">
                        {delivery.eventType}
                      </code>
                      {delivery.isTest && (
                        <Badge variant="secondary">Test</Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    {/* A pending Delivery has not been sent: no response to show. */}
                    {delivery.lastAttempt && (
                      <WebhookDeliveryResponse
                        responseStatus={delivery.lastAttempt.responseStatus}
                        durationMs={delivery.lastAttempt.durationMs}
                      />
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground tabular-nums">
                    {delivery.attemptCount}
                  </TableCell>
                  <TableCell
                    className="text-right text-sm text-muted-foreground"
                    title={delivery.createdAt.toLocaleString("en-US")}
                  >
                    {formatDistanceToNow(delivery.createdAt, {
                      addSuffix: true,
                    })}
                  </TableCell>
                </TableRow>
                {isOpen && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={6}
                      className="p-5 whitespace-normal md:px-6"
                    >
                      {/* As wide as the frame, which a table on a phone is not. */}
                      <div className="sticky left-5 w-[calc(100cqw-2.5rem)] md:left-6 md:w-[calc(100cqw-3rem)]">
                        <WebhookDeliveryDetail
                          endpointId={endpointId}
                          deliveryId={delivery.id}
                          actionUnavailableReason={actionUnavailableReason}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
