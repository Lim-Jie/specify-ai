import type { WebhookEndpointHealth } from "@/app/_domains/webhooks/_types/webhook-endpoint-health";
import { Badge } from "@workspace/ui/components/badge";

type WebhookEndpointBadgeProps = {
  health: WebhookEndpointHealth["kind"];
};

const BADGES = {
  failing: { label: "Failing", variant: "destructive" },
  disabled: { label: "Disabled", variant: "secondary" },
} as const;

/**
 * Failing or Disabled, as the list row and the endpoint page header show it.
 * An endpoint that works needs no mark.
 */
export function WebhookEndpointBadge({ health }: WebhookEndpointBadgeProps) {
  if (health === "active") return null;

  const { label, variant } = BADGES[health];
  return <Badge variant={variant}>{label}</Badge>;
}
