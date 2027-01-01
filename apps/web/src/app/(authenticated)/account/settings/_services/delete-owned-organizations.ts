import { SubscriptionStatus } from "@/app/_domains/subscription";
import { expireOrganizationTestimonialRequest } from "@/app/_domains/testimonial/_services/expire-organization-testimonial-request";
import { deleteProject } from "@/app/(authenticated)/(project)/settings/_services/delete-project";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

// What Stripe no longer charges, and never will. The deletion of a single
// Organization waits for the same statuses.
const ENDED_STATUSES: string[] = [
  SubscriptionStatus.Canceled,
  SubscriptionStatus.Incomplete,
  SubscriptionStatus.IncompleteExpired,
];

/**
 * Runs before a User is deleted: deletes the Organizations they own alone, with
 * their Projects and stored files. Refuses, before it deletes anything, when
 * one of them has other Members, who would be left without an owner, or a
 * Subscription that would go on being charged.
 */
export async function deleteOwnedOrganizations(
  { userId }: { userId: string },
  db: typeof prisma = prisma,
) {
  const organizations = await db.organization.findMany({
    where: {
      members: {
        some: { userId, role: "owner" },
        none: { userId: { not: userId }, role: "owner" },
      },
    },
    select: {
      id: true,
      name: true,
      _count: { select: { members: { where: { userId: { not: userId } } } } },
      projects: { select: { id: true } },
    },
  });

  if (organizations.length === 0) return;

  const shared = organizations.find(({ _count }) => _count.members > 0);
  if (shared) {
    throw new PreconditionFailedError(
      `The organization "${shared.name}" has other members and no other owner. Remove them before deleting the account.`,
    );
  }

  const subscription = await db.subscription.findFirst({
    where: {
      referenceId: { in: organizations.map(({ id }) => id) },
      stripeSubscriptionId: { not: null },
      status: { notIn: ENDED_STATUSES },
    },
    select: { referenceId: true },
  });
  const paying = organizations.find(
    ({ id }) => id === subscription?.referenceId,
  );
  if (paying) {
    throw new PreconditionFailedError(
      `The organization "${paying.name}" has a subscription that has not ended. Cancel it, and delete the account once it has ended.`,
    );
  }

  for (const { id, projects } of organizations) {
    for (const project of projects) {
      await deleteProject({ projectId: project.id, userId }, db);
    }
    await expireOrganizationTestimonialRequest(
      { organizationId: id, now: new Date() },
      db,
    );
    await db.organization.delete({ where: { id } });
  }
}
