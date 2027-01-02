import { findRunningSubscription } from "@/app/_domains/subscription/_services/find-running-subscription";
import { expireOrganizationTestimonialRequest } from "@/app/_domains/testimonial/_services/expire-organization-testimonial-request";
import { deleteProject } from "@/app/(authenticated)/(project)/settings/_services/delete-project";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/**
 * Runs before a single Organization is deleted: deletes its Projects with their
 * stored files, which the database would leave behind. Refuses, before it
 * deletes anything, for the Organization that every User starts with, and while
 * a Subscription would go on being charged.
 */
export async function deleteOrganizationContents(
  { organizationId, userId }: { organizationId: string; userId: string },
  db: typeof prisma = prisma,
  removeProject: typeof deleteProject = deleteProject,
) {
  const organization = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { isDefault: true, projects: { select: { id: true } } },
  });

  if (organization.isDefault) {
    throw new PreconditionFailedError(
      "The default organization cannot be deleted.",
    );
  }

  // Better Auth checks this too, but only once the Projects would be gone.
  if (
    await findRunningSubscription({ organizationIds: [organizationId] }, db)
  ) {
    throw new PreconditionFailedError(
      "This organization has a subscription that has not ended. Cancel it, and delete the organization once it has ended.",
    );
  }

  for (const { id } of organization.projects) {
    await removeProject({ projectId: id, userId }, db);
  }
  // Before the Organization goes: its deletion nulls the request's link to it.
  await expireOrganizationTestimonialRequest(
    { organizationId, now: new Date() },
    db,
  );
}
