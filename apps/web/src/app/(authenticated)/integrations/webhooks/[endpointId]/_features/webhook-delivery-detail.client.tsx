"use client";

import { WEBHOOK_ATTEMPT_MAX_COUNT } from "@/app/_domains/webhooks/_helpers/webhook-limits";
import type { GetWebhookDeliveryOutput } from "@/app/_domains/webhooks/_services/get-webhook-delivery";
import type { WebhookDeliveryStopReason } from "@/app/_domains/webhooks/_types/webhook-delivery-stop-reason";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { CopyableText } from "@workspace/ui/components/copyable-text";
import { Empty, EmptyHeader, EmptyTitle } from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { type ReactNode, useState } from "react";
import { WebhookDeliveryResponse } from "../../../_features/webhooks/webhook-delivery-response";
import { RedeliverWebhookDeliveryButton } from "./redeliver-webhook-delivery-button.client";

const STOP_REASON_MESSAGE: Record<WebhookDeliveryStopReason, string> = {
  endpoint_disabled: "Stopped because the endpoint was disabled.",
  payload_deleted: "Stopped because its feedback or project was deleted.",
  runner_gave_up: "Delivery was given up before its attempts ran out.",
};

type WebhookDeliveryDetailProps = {
  endpointId: string;
  deliveryId: string;
  /** Why the endpoint's actions are unavailable (Plan, encryption key), null when they are not. */
  actionUnavailableReason: string | null;
};

/** An open Delivery of the log: its Attempts, what was sent and what came back. */
export function WebhookDeliveryDetail({
  endpointId,
  deliveryId,
  actionUnavailableReason,
}: WebhookDeliveryDetailProps) {
  const trpc = useTRPC();
  const deliveryQuery = useQuery(
    trpc.authenticated.integrations.webhookEndpoint.getDelivery.queryOptions({
      endpointId,
      deliveryId,
    }),
  );

  return matchQueryStatus(deliveryQuery, {
    Loading: (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-24 w-full" />
      </div>
    ),
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the delivery</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    // A Delivery read always returns one or throws "not found".
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Delivery not found</EmptyTitle>
        </EmptyHeader>
      </Empty>
    ),
    Success: ({ data }) => (
      <DeliveryDetail
        endpointId={endpointId}
        delivery={data}
        actionUnavailableReason={actionUnavailableReason}
      />
    ),
  });
}

type DeliveryDetailProps = {
  endpointId: string;
  delivery: GetWebhookDeliveryOutput;
  actionUnavailableReason: string | null;
};

function DeliveryDetail({
  endpointId,
  delivery,
  actionUnavailableReason,
}: DeliveryDetailProps) {
  const { nextAttempt, stopReason, attempts } = delivery;
  // Null follows the most recent Attempt, also after a refetch adds one.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected =
    attempts.find(({ id }) => id === selectedId) ?? attempts.at(-1);

  return (
    <div className="flex flex-col gap-6 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
            Event ID
            <CopyableText className="font-mono text-foreground">
              {delivery.webhookEvent.publicId}
            </CopyableText>
          </span>
          {nextAttempt && (
            <p className="text-sm text-muted-foreground">
              Attempt {nextAttempt.rank} of {WEBHOOK_ATTEMPT_MAX_COUNT} is
              scheduled{" "}
              <span title={nextAttempt.at.toLocaleString("en-US")}>
                {formatDistanceToNow(nextAttempt.at, { addSuffix: true })}
              </span>
              .
            </p>
          )}
          {stopReason && (
            <p className="text-sm text-muted-foreground">
              {STOP_REASON_MESSAGE[stopReason]}
            </p>
          )}
        </div>
        <RedeliverWebhookDeliveryButton
          endpointId={endpointId}
          deliveryId={delivery.id}
          refusal={delivery.redeliveryRefusal}
          actionUnavailableReason={actionUnavailableReason}
        />
      </div>

      {selected ? (
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-[13rem_minmax(0,1fr)]">
          <AttemptList
            attempts={attempts}
            selectedId={selected.id}
            onSelect={setSelectedId}
          />
          <AttemptExchange delivery={delivery} attempt={selected} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            This delivery has not been attempted yet.
          </p>
          {delivery.isPayloadDeleted && <PayloadDeletedNotice />}
        </div>
      )}
    </div>
  );
}

type Attempt = GetWebhookDeliveryOutput["attempts"][number];

type AttemptListProps = {
  attempts: Attempt[];
  selectedId: string;
  onSelect: (attemptId: string) => void;
};

function AttemptList({ attempts, selectedId, onSelect }: AttemptListProps) {
  return (
    <ol className="flex flex-col gap-1" aria-label="Attempts">
      {attempts
        .map((attempt, index) => ({ attempt, number: index + 1 }))
        .reverse()
        .map(({ attempt, number }) => (
          <li key={attempt.id}>
            <button
              type="button"
              onClick={() => onSelect(attempt.id)}
              aria-current={attempt.id === selectedId}
              className={cn(
                "flex w-full flex-col items-start gap-0.5 rounded-md px-3 py-2.5 text-left text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                attempt.id === selectedId && "bg-muted",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="font-medium">Attempt {number}</span>
                {attempt.isManual && (
                  <span className="text-muted-foreground">Manual</span>
                )}
              </span>
              <WebhookDeliveryResponse
                responseStatus={attempt.responseStatus}
                durationMs={attempt.durationMs}
              />
              <span
                className="text-muted-foreground"
                title={attempt.attemptedAt.toLocaleString("en-US")}
              >
                {formatDistanceToNow(attempt.attemptedAt, { addSuffix: true })}
              </span>
            </button>
          </li>
        ))}
    </ol>
  );
}

function PayloadDeletedNotice() {
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      <p className="font-medium">Payload deleted</p>
      <p className="text-muted-foreground">
        The feedback or project of this event was deleted, and its content with
        it. The delivery cannot be redelivered.
      </p>
    </div>
  );
}

type AttemptExchangeProps = {
  delivery: GetWebhookDeliveryOutput;
  attempt: Attempt;
};

function AttemptExchange({ delivery, attempt }: AttemptExchangeProps) {
  const headers = Object.entries(attempt.requestHeaders)
    .map(([name, value]) => `${name}: ${value}`)
    .join("\n");

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ExchangeSection title="Request headers">
        <CodeBlock>{headers}</CodeBlock>
      </ExchangeSection>

      <ExchangeSection title="Request body">
        {delivery.isPayloadDeleted ? (
          <PayloadDeletedNotice />
        ) : (
          <CodeBlock>{JSON.stringify(delivery.payload, null, 2)}</CodeBlock>
        )}
      </ExchangeSection>

      <ExchangeSection title="Response">
        {attempt.responseStatus === null ? (
          <p className="text-sm text-muted-foreground">
            {attempt.failureReason ?? "No response was received."}
          </p>
        ) : (
          <CodeBlock>
            {isBlank(attempt.responseBody)
              ? "Empty body."
              : attempt.responseBody}
          </CodeBlock>
        )}
      </ExchangeSection>
    </div>
  );
}

// A receiver may answer with no body at all, read as an empty excerpt.
function isBlank(responseBody: string | null): responseBody is null | "" {
  return responseBody === null || responseBody === "";
}

type ExchangeSectionProps = {
  title: string;
  children: ReactNode;
};

function ExchangeSection({ title, children }: ExchangeSectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-sm font-medium">{title}</h4>
      {children}
    </section>
  );
}

type CodeBlockProps = {
  children: string;
};

function CodeBlock({ children }: CodeBlockProps) {
  return (
    <pre className="max-h-80 overflow-auto rounded-lg bg-muted px-4 py-3 font-mono text-sm break-all whitespace-pre-wrap">
      {children}
    </pre>
  );
}
