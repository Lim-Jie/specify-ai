import { inngest } from "@/server/inngest";
import {
  buildEvent,
  linearOAuthRevokedEvent,
  linearWebhookIssueEvent,
} from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import crypto from "crypto";
import type { TrackerWebhookOutcome } from "../../_types/webhook-outcome";
import { runOncePerDelivery } from "../run-once-per-delivery";

type HandleLinearWebhookInput = {
  /** The `linear-delivery` header, as the route read it. Linear omits it. */
  deliveryId: string | null;
  /** The raw body, kept for the replay key Linear leaves us to derive. */
  rawBody: string;
  /** The parsed body. Linear's own payload types are not installed. */
  payload: unknown;
};

type LinearWebhookPayload = {
  action: string;
  type: string;
  organizationId?: string;
  data?: Record<string, unknown>;
  webhookId?: string;
  webhookTimestamp?: number;
  url?: string;
};

/**
 * Owns what happens after a Linear delivery is authentic: replay protection,
 * the Installation lookup and the event emission. The route keeps the signature
 * verification and maps the outcome to HTTP.
 */
export async function handleLinearWebhook({
  deliveryId,
  rawBody,
  payload,
}: HandleLinearWebhookInput): Promise<TrackerWebhookOutcome> {
  return (
    (await runOncePerDelivery(
      `webhook:linear:${deliveryId ?? hashOfBody(rawBody)}`,
      () => handleEvent(payload as LinearWebhookPayload),
    )) ?? { status: "skipped", reason: "duplicate_delivery" }
  );
}

async function handleEvent({
  action,
  type,
  organizationId,
  data,
}: LinearWebhookPayload): Promise<TrackerWebhookOutcome> {
  if (!organizationId) {
    return { status: "ignored", reason: "no_organization_id" };
  }

  const installation = await prisma.linearInstallation.findUnique({
    where: { linearOrgId: organizationId },
    select: { id: true },
  });

  if (!installation) {
    // Either a stale webhook from a disconnected workspace, or a workspace that
    // hasn't completed install. Acknowledge so Linear stops retrying.
    return { status: "ignored", reason: "no_installation" };
  }

  if (type === "Issue") {
    await inngest.send(
      buildEvent(linearWebhookIssueEvent, {
        action,
        organizationId,
        installationId: installation.id,
        issue: typeof data?.id === "string" ? { id: data.id } : undefined,
      }),
    );
    return { status: "accepted" };
  }

  if (type === "AppUserAuthentication") {
    if (action === "remove" || action === "revoke") {
      await inngest.send(
        buildEvent(linearOAuthRevokedEvent, {
          organizationId,
          installationId: installation.id,
        }),
      );
    }
    return { status: "accepted" };
  }

  return { status: "ignored", reason: `type:${type}` };
}

/** Linear's `linear-delivery` header isn't always present. */
function hashOfBody(rawBody: string) {
  return crypto.createHash("sha256").update(rawBody).digest("hex");
}
