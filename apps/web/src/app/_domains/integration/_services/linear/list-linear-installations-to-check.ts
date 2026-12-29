import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { prisma } from "@workspace/db";
import { receivesLinearWebhooks } from "../../_helpers/linear/receives-linear-webhooks";

/**
 * The connections whose changes no webhook brings here: every one made with an
 * API key, and on a server Linear cannot deliver to, the app's as well. Only
 * those with a linked team, which is also how a deleted key is noticed before
 * the next comment needs it.
 */
export async function listLinearInstallationsToCheck(
  { now }: { now: Date },
  db: typeof prisma = prisma,
) {
  const webhooksArrive = receivesLinearWebhooks({
    baseUrl: getAuthBaseUrl(),
    signingSecret: process.env.LINEAR_WEBHOOK_SIGNING_SECRET,
  });

  return db.linearInstallation.findMany({
    where: {
      healthState: "connected",
      ...(webhooksArrive && { connectedWith: "api_key" }),
      projectLinks: { some: {} },
      OR: [
        { issueChecksPausedUntil: null },
        { issueChecksPausedUntil: { lte: now } },
      ],
    },
    select: { id: true },
  });
}

export type ListLinearInstallationsToCheckOutput = Awaited<
  ReturnType<typeof listLinearInstallationsToCheck>
>;
