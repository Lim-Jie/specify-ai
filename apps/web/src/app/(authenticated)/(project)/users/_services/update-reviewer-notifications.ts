import { readReviewerEmailState } from "@/app/_domains/status-email";
import { updateReviewerEmail } from "@/app/_domains/status-email/_services/update-reviewer-email";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateReviewerNotificationsInput } from "./update-reviewer-notifications.schema";

type Dependencies = {
  updateEmail: typeof updateReviewerEmail;
};

/**
 * The team's settings of a Reviewer's status emails: the address, and whether
 * they are a developer, who is never emailed. A new address is sent a
 * confirmation first, and receives nothing else until it is confirmed.
 */
export async function updateReviewerNotifications(
  {
    reviewerId,
    email,
    isDeveloper,
    resendConfirmation,
    userId,
    ip,
  }: UpdateReviewerNotificationsInput & { userId: string; ip: string | null },
  db: typeof prisma = prisma,
  { updateEmail }: Dependencies = { updateEmail: updateReviewerEmail },
) {
  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    select: {
      email: true,
      project: { select: { organizationId: true } },
    },
  });

  if (!reviewer) {
    throw new NotFoundError("User not found.");
  }

  // Ownership of the Reviewer runs through its Project's Organization, so the
  // denial needs the loaded row and lives here rather than at the transport edge.
  const membership = await db.member.findFirst({
    where: {
      organizationId: reviewer.project.organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const address = email === "" ? null : email.trim().toLowerCase();
  let confirmationSent = false;
  if (address !== reviewer.email || (address && resendConfirmation)) {
    ({ confirmationSent } = await updateEmail(
      { reviewerId, email: address, ip },
      db,
    ));
  }

  const updated = await db.reviewer.update({
    where: { id: reviewerId },
    data: { isDeveloper },
    select: {
      email: true,
      emailConfirmedAt: true,
      emailUnsubscribedAt: true,
      isDeveloper: true,
    },
  });

  return {
    email: updated.email,
    emailState: readReviewerEmailState(updated),
    isDeveloper: updated.isDeveloper,
    confirmationSent,
  };
}
