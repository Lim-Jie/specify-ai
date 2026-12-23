import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { deleteAssets } from "@/server/storage/delete-assets";
import { prisma } from "@workspace/db";
import type { DeleteReviewerInput } from "./delete-reviewer.schema";

export async function deleteReviewer(
  { reviewerId, userId }: DeleteReviewerInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    include: { project: true },
  });

  if (!reviewer) {
    throw new NotFoundError("Reviewer not found.");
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

  // The cascade removes the Reviewer's Feedback but only nulls each Asset
  // reference or drops the audio segment rows, so the screenshots, Recordings,
  // audio segments and joined audio are collected first and freed after.
  const feedbackAssets = await db.feedback.findMany({
    where: {
      reviewerId,
      OR: [
        { screenshotId: { not: null } },
        { screenshotAfterId: { not: null } },
        { recordingId: { not: null } },
        { audioSegments: { some: {} } },
        { joinedAudioId: { not: null } },
      ],
    },
    select: {
      screenshotId: true,
      screenshotAfterId: true,
      recordingId: true,
      audioSegments: { select: { assetId: true } },
      joinedAudioId: true,
    },
  });

  await db.reviewer.delete({
    where: { id: reviewerId },
  });

  await deleteAssets(
    feedbackAssets
      .flatMap((feedback) => [
        feedback.screenshotId,
        feedback.screenshotAfterId,
        feedback.recordingId,
        ...feedback.audioSegments.map((segment) => segment.assetId),
        feedback.joinedAudioId,
      ])
      .filter((id): id is string => id !== null),
  );

  return { id: reviewerId };
}
