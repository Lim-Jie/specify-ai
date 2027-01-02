import type { ListWebhookEndpointsOutput } from "@/app/_domains/webhooks/_services/list-webhook-endpoints";
import { Button } from "@workspace/ui/components/button";
import Link from "next/link";

type WebhookEndpointListNoteProps = {
  list: ListWebhookEndpointsOutput;
};

/**
 * Why no endpoint can be added: the upgrade prompt on a Plan without webhooks,
 * the variable to set while the key is missing, or the maximum.
 */
export function WebhookEndpointListNote({
  list,
}: WebhookEndpointListNoteProps) {
  if (!list.hasWebhooksFeature) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Webhooks are available on Pro and Agency.
        </p>
        <Button size="sm" asChild>
          <Link href="/account/billing">Upgrade</Link>
        </Button>
      </div>
    );
  }

  if (!list.isConfigured) {
    return (
      <p className="text-sm text-muted-foreground">
        Webhooks are not configured on this instance. Set{" "}
        <code className="font-mono wrap-anywhere">
          WEBHOOK_SIGNING_SECRET_ENCRYPTION_KEY
        </code>{" "}
        to add endpoints.
      </p>
    );
  }

  if (list.canAddEndpoint) return null;

  return (
    <p className="text-sm text-muted-foreground">
      This organization has the maximum number of webhook endpoints. Delete one
      before adding another.
    </p>
  );
}
