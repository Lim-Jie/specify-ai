import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import type { UpdateClaudeSubscriptionInput } from "./update-claude-subscription.schema";

/**
 * Removes the Claude subscription of the computer Specify runs on from the
 * Organization, or restores it. Claude Code itself stays signed in.
 */
export async function updateClaudeSubscription(
  {
    organizationId,
    isEnabled,
    userId,
  }: UpdateClaudeSubscriptionInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError(
      "Only owners and admins can change the Claude connection.",
    );
  }

  if (!isLocalInstance()) {
    throw new PreconditionFailedError(
      "A Claude subscription is only used when Specify runs on your own computer.",
    );
  }

  await db.organization.update({
    where: { id: organizationId },
    data: { claudeSubscriptionRemovedAt: isEnabled ? null : new Date() },
    select: { id: true },
  });

  return { organizationId, isEnabled };
}
