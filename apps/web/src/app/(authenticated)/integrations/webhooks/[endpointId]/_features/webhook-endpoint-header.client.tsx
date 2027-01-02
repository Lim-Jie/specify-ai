"use client";

import { DashboardPageHeader } from "@/app/_components/dashboard/dashboard-page-header";
import { getWebhookEndpointSummary } from "@/app/_domains/webhooks/_helpers/get-webhook-endpoint-summary";
import type { GetWebhookEndpointOutput } from "@/app/_domains/webhooks/_services/get-webhook-endpoint";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { useState } from "react";
import { getWebhookActionUnavailableReason } from "../_helpers/get-webhook-action-unavailable-reason";
import { WebhookEndpointBadge } from "../../../_features/webhooks/webhook-endpoint-badge";
import { WebhookEndpointDisabledNotice } from "./webhook-endpoint-disabled-notice.client";
import { WebhookEndpointFailingNotice } from "./webhook-endpoint-failing-notice";
import {
  SendWebhookTestEventButton,
  SendWebhookTestEventDialog,
} from "./send-webhook-test-event-dialog.client";
import { WebhookEndpointMenu } from "./webhook-endpoint-menu.client";

type WebhookEndpointHeaderProps = {
  endpoint: GetWebhookEndpointOutput;
};

/**
 * URL, description, coverage and badge, with the menu on the right, then the
 * notices.
 */
export function WebhookEndpointHeader({
  endpoint,
}: WebhookEndpointHeaderProps) {
  const [isTestEventOpen, setTestEventOpen] = useState(false);

  return (
    <>
      <DashboardPageHeader
        title={endpoint.url}
        description={
          <>
            {endpoint.description && (
              <span className="block text-foreground">
                {endpoint.description}
              </span>
            )}
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {getWebhookEndpointSummary(endpoint)}
              <WebhookEndpointBadge health={endpoint.health.kind} />
            </span>
          </>
        }
        actions={
          <>
            <SendWebhookTestEventButton
              unavailableReason={getWebhookActionUnavailableReason(endpoint)}
              onClick={() => setTestEventOpen(true)}
            />
            <SendWebhookTestEventDialog
              endpointId={endpoint.id}
              eventTypes={endpoint.eventTypes}
              open={isTestEventOpen}
              onOpenChange={setTestEventOpen}
            />
            <WebhookEndpointMenu
              endpointId={endpoint.id}
              url={endpoint.url}
              isDisabled={endpoint.health.kind === "disabled"}
              canToggle={endpoint.hasWebhooksFeature}
            />
          </>
        }
      />

      <div className="mb-7 flex flex-col gap-3 empty:hidden">
        {endpoint.disabled && (
          <WebhookEndpointDisabledNotice
            endpointId={endpoint.id}
            disabled={endpoint.disabled}
            canEnable={endpoint.hasWebhooksFeature}
          />
        )}

        {endpoint.health.kind === "failing" && (
          <WebhookEndpointFailingNotice health={endpoint.health} />
        )}

        {!endpoint.hasWebhooksFeature && (
          <Alert>
            <AlertTitle>
              This endpoint receives nothing on this plan.
            </AlertTitle>
            <AlertDescription>
              It is kept as it is, and receives events again once the plan
              includes webhooks. You can read it, reveal its signing secret and
              delete it.
            </AlertDescription>
          </Alert>
        )}

        {endpoint.coverage.kind === "none" && endpoint.hasWebhooksFeature && (
          <Alert>
            <AlertTitle>This endpoint receives nothing</AlertTitle>
            <AlertDescription>
              The projects it covered were deleted. Choose projects again, or
              cover all projects, in Settings.
            </AlertDescription>
          </Alert>
        )}
      </div>
    </>
  );
}
