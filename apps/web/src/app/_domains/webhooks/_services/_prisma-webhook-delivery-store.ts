import { prisma } from "@workspace/db";
import { Prisma } from "@workspace/db/types";
import { WebhookDeliveryStatusEnum } from "../_helpers/webhook-delivery-status";
import type { WebhookDeliveryStatus } from "../_types/webhook-delivery-status";
import type { WebhookDeliveryStore } from "./_webhook-delivery-store";

const UNDER_WAY: WebhookDeliveryStatus[] = ["pending", "retrying"];

/** The production Webhook delivery store. */
export function prismaWebhookDeliveryStore(
  db: typeof prisma = prisma,
): WebhookDeliveryStore {
  return {
    async findDelivery(deliveryId) {
      const delivery = await db.webhookDelivery.findUnique({
        where: { id: deliveryId },
        select: {
          id: true,
          status: true,
          isTest: true,
          nextAttemptAt: true,
          webhookEvent: {
            select: {
              id: true,
              publicId: true,
              payload: true,
              feedbackId: true,
              projectId: true,
            },
          },
          endpoint: {
            select: {
              id: true,
              url: true,
              disabledAt: true,
              failingSince: true,
              failureEmailSent: true,
              signingSecrets: {
                select: {
                  id: true,
                  secretEncrypted: true,
                  createdAt: true,
                  expiresAt: true,
                },
              },
            },
          },
        },
      });
      if (!delivery) return null;
      return {
        ...delivery,
        status: WebhookDeliveryStatusEnum.parse(delivery.status),
      };
    },
    countAutomaticAttempts(deliveryId) {
      return db.webhookAttempt.count({
        where: { deliveryId, isManual: false },
      });
    },
    async recordAttempt({ deliveryId, attempt, getOutcome }) {
      return db.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT "id"
          FROM "webhook_endpoint"
          WHERE "id" = (
            SELECT "endpointId" FROM "webhook_delivery" WHERE "id" = ${deliveryId}
          )
          FOR UPDATE
        `;
        const { status, endpointId, endpoint } =
          await tx.webhookDelivery.findUniqueOrThrow({
            where: { id: deliveryId },
            select: {
              status: true,
              endpointId: true,
              endpoint: {
                select: { failingSince: true, failureEmailSent: true },
              },
            },
          });
        const outcome = getOutcome({
          status: WebhookDeliveryStatusEnum.parse(status),
          endpoint,
        });
        const { progress, endpointHealth, disabledAt } = outcome;

        await tx.webhookAttempt.create({ data: { ...attempt, deliveryId } });
        if (progress) {
          await tx.webhookDelivery.update({
            where: { id: deliveryId },
            data: progress,
          });
        }
        const disabled = disabledAt
          ? {
              disabledAt,
              disabledCause: "specify" as const,
              disabledById: null,
            }
          : {};
        if (endpointHealth || disabledAt) {
          await tx.webhookEndpoint.update({
            where: { id: endpointId },
            data: { ...endpointHealth, ...disabled },
          });
        }
        if (disabledAt) {
          await tx.webhookDelivery.updateMany({
            where: { endpointId, status: { in: UNDER_WAY } },
            data: {
              status: "failed",
              stopReason: "endpoint_disabled",
              completedAt: disabledAt,
              nextAttemptAt: null,
            },
          });
        }
        return outcome;
      });
    },
    async failDelivery({ deliveryId, stopReason, completedAt }) {
      // Conditional on the status, so a Delivery that finished meanwhile
      // keeps its outcome.
      await db.webhookDelivery.updateMany({
        where: { id: deliveryId, status: { in: UNDER_WAY } },
        data: {
          status: "failed",
          stopReason,
          completedAt,
          nextAttemptAt: null,
        },
      });
    },
    async clearWebhookEventPayload(webhookEventId) {
      await db.webhookEvent.update({
        where: { id: webhookEventId },
        data: { payload: Prisma.DbNull },
      });
    },
  };
}
