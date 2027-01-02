import { prisma } from "@workspace/db";
import { SubscriptionStatus } from "../_helpers/subscription-plans";

// What Stripe no longer charges, and never will. Better Auth lets an
// Organization go at the same statuses.
const ENDED_STATUSES: string[] = [
  SubscriptionStatus.Canceled,
  SubscriptionStatus.Incomplete,
  SubscriptionStatus.IncompleteExpired,
];

/** A Subscription of one of the Organizations that Stripe may still charge. */
export async function findRunningSubscription(
  { organizationIds }: { organizationIds: string[] },
  db: Pick<typeof prisma, "subscription"> = prisma,
) {
  return db.subscription.findFirst({
    where: {
      referenceId: { in: organizationIds },
      stripeSubscriptionId: { not: null },
      status: { notIn: ENDED_STATUSES },
    },
    select: { referenceId: true },
  });
}

export type FindRunningSubscriptionOutput = Awaited<
  ReturnType<typeof findRunningSubscription>
>;
