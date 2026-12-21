import {
  WebhookEndpointDisabledEmail,
  type WebhookEndpointDisabledEmailProps,
} from "@/lib/mailer/templates/webhook-endpoint-disabled";
import { mailer } from "@/lib/mailer/client";
import type { Mailer } from "@/lib/mailer/types";
import { render } from "@react-email/components";
import { prisma } from "@workspace/db";
import { createElement } from "react";

import type { WebhookEndpointDisabledCause } from "../_types/webhook-endpoint-disabled-cause";
import {
  findWebhookEndpointForEmail,
  sendWebhookEndpointEmailToRecipients,
} from "./_webhook-endpoint-email";

const SPECIFY_CAUSE: WebhookEndpointDisabledCause = "specify";

/**
 * Tells the owners and admins of a Webhook endpoint's Organization that Specify
 * disabled it after 5 days of failed Attempts. The endpoint is read again: deleted, enabled again, or Disabled by a Member since, it sends
 * nothing.
 */
export async function sendWebhookEndpointDisabledEmail(
  { endpointId }: { endpointId: string },
  db: typeof prisma = prisma,
  mail: Mailer = mailer,
) {
  const endpoint = await findWebhookEndpointForEmail(endpointId, db);
  if (!endpoint) return { sent: false, reason: "endpoint_deleted" } as const;
  if (!endpoint.disabledAt || endpoint.disabledCause !== SPECIFY_CAUSE) {
    return { sent: false, reason: "not_disabled_by_specify" } as const;
  }
  if (endpoint.recipients.length === 0) {
    return { sent: false, reason: "no_recipient" } as const;
  }

  const body = await render(
    createElement<WebhookEndpointDisabledEmailProps>(
      WebhookEndpointDisabledEmail,
      {
        endpointUrl: endpoint.url,
        endpointDescription: endpoint.description ?? undefined,
        endpointLink: endpoint.link,
      },
    ),
  );
  const result = await sendWebhookEndpointEmailToRecipients(
    {
      recipients: endpoint.recipients,
      subject: "A webhook endpoint was disabled",
      body,
    },
    mail,
  );
  return { sent: true, ...result } as const;
}
