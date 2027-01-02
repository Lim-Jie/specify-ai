"use client";

import { getWebhookEndpointSummary } from "@/app/_domains/webhooks/_helpers/get-webhook-endpoint-summary";
import type { ListWebhookEndpointsOutput } from "@/app/_domains/webhooks/_services/list-webhook-endpoints";
import { ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { WebhookEndpointBadge } from "./webhook-endpoint-badge";

type WebhookEndpointRowProps = {
  endpoint: ListWebhookEndpointsOutput["endpoints"][number];
};

export function WebhookEndpointRow({ endpoint }: WebhookEndpointRowProps) {
  return (
    <Link
      href={`/integrations/webhooks/${endpoint.id}` as Route}
      className="group flex items-center gap-3 px-5 py-4 transition-colors outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset md:px-6"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <code className="truncate font-mono text-sm font-medium">
          {endpoint.url}
        </code>
        <span className="truncate text-sm text-muted-foreground">
          {getWebhookEndpointSummary(endpoint)}
        </span>
      </div>
      <WebhookEndpointBadge health={endpoint.health.kind} />
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
