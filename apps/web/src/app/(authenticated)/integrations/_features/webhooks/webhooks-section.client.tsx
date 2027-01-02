"use client";

import { canManageWebhooks } from "@/app/_domains/webhooks/_helpers/can-manage-webhooks";
import { useActiveMemberRole } from "@/lib/auth";
import { WebhookEndpointList } from "./webhook-endpoint-list.client";

/** The "Webhooks" section of the Integrations page, absent for a `member`. */
export function WebhooksSection() {
  const { data: memberRole } = useActiveMemberRole();

  if (!canManageWebhooks(memberRole?.role)) return null;

  return <WebhookEndpointList />;
}
