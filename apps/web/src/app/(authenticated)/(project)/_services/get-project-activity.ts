import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetProjectActivityInput } from "./get-project-activity.schema";

/**
 * One opaque value per part of the Project, different after each change to it.
 * An open dashboard asks for this every few seconds, so it only counts.
 */
export async function getProjectActivity(
  { projectId, userId }: GetProjectActivityInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: project.organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const changes = {
    where: { projectId },
    _count: { _all: true },
    _max: { updatedAt: true },
  } as const;
  const [feedback, conversations, comments] = await Promise.all([
    db.feedback.aggregate(changes),
    db.voiceConversation.aggregate(changes),
    // A comment leaves its Feedback untouched. None is edited, and a deleted one
    // keeps its row, so the two counts tell every change.
    db.feedbackComment.aggregate({
      where: { feedback: { projectId } },
      _count: { _all: true, deletedAt: true },
    }),
  ]);

  return {
    feedback: `${toVersion(feedback)}:${comments._count._all}:${comments._count.deletedAt}`,
    conversations: toVersion(conversations),
  };
}

// The count catches a deletion, which leaves every other row untouched.
function toVersion(changes: {
  _count: { _all: number };
  _max: { updatedAt: Date | null };
}) {
  return `${changes._count._all}:${changes._max.updatedAt?.getTime() ?? 0}`;
}

export type GetProjectActivityOutput = Awaited<
  ReturnType<typeof getProjectActivity>
>;
