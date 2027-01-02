import { findRunningSubscription } from "@/app/_domains/subscription/_services/find-running-subscription";
import { deleteTestimonialPhotos } from "@/app/_domains/testimonial/_services/delete-testimonial-photos";
import { expireOrganizationTestimonialRequest } from "@/app/_domains/testimonial/_services/expire-organization-testimonial-request";
import { listTestimonialPhotoKeys } from "@/app/_domains/testimonial/_services/list-testimonial-photo-keys";
import { listProjectAssetIds } from "@/app/(authenticated)/(project)/settings/_services/list-project-asset-ids";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { deleteAssets } from "@/server/storage/delete-assets";
import { prisma } from "@workspace/db";

// The default of five seconds is short for an Organization with many comments.
const TRANSACTION_TIMEOUT_MS = 60_000;

/**
 * Deletes a User with the Organizations they own alone, and the Projects and
 * stored files of those. The rows go together or not at all. Refuses when one of
 * the Organizations has other Members, who would be left without an owner, or a
 * Subscription that would go on being charged.
 */
export async function deleteUserWithOrganizations(
  { userId }: { userId: string },
  db: typeof prisma = prisma,
) {
  const organizations = await listDeletableOrganizations({ userId }, db);
  const organizationIds = organizations.map(({ id }) => id);

  const assetIds = await listProjectAssetIds(
    {
      projectIds: organizations.flatMap(({ projects }) =>
        projects.map(({ id }) => id),
      ),
    },
    db,
  );
  const photoKeys = await listTestimonialPhotoKeys({ userId }, db);

  for (const organizationId of organizationIds) {
    await expireOrganizationTestimonialRequest(
      { organizationId, now: new Date() },
      db,
    );
  }

  const user = await db.$transaction(
    async (tx) => {
      await tx.organization.deleteMany({
        where: { id: { in: organizationIds } },
      });
      return tx.user.delete({
        where: { id: userId },
        select: { id: true, email: true },
      });
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  // Logged, not thrown: the User is gone, so there is nothing to try again.
  await deleteAssets(assetIds).catch((error: unknown) => {
    console.error("Failed to delete the Assets of a deleted User", {
      assetIds,
      error,
    });
  });
  await deleteTestimonialPhotos({ keys: photoKeys });

  return user;
}

export type DeleteUserWithOrganizationsOutput = Awaited<
  ReturnType<typeof deleteUserWithOrganizations>
>;

async function listDeletableOrganizations(
  { userId }: { userId: string },
  db: typeof prisma,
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

  if (organizations.length === 0) return [];

  const shared = organizations.find(({ _count }) => _count.members > 0);
  if (shared) {
    throw new PreconditionFailedError(
      `The organization "${shared.name}" has other members and no other owner. Remove them before deleting the account.`,
    );
  }

  const subscription = await findRunningSubscription(
    { organizationIds: organizations.map(({ id }) => id) },
    db,
  );
  const paying = organizations.find(
    ({ id }) => id === subscription?.referenceId,
  );
  if (paying) {
    throw new PreconditionFailedError(
      `The organization "${paying.name}" has a subscription that has not ended. Cancel it, and delete the account once it has ended.`,
    );
  }

  return organizations;
}
