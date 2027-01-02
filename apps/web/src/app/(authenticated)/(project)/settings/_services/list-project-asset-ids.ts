import { prisma } from "@workspace/db";

/**
 * Every Asset that the Projects hold: the screenshots, the Recordings with their
 * audio segments and joined audio, and the Videos' file and Poster. Read before
 * the Projects are deleted: the cascades only null each Asset reference or drop
 * the audio segment rows.
 */
export async function listProjectAssetIds(
  { projectIds }: { projectIds: string[] },
  db: typeof prisma = prisma,
) {
  const feedbackAssets = await db.feedback.findMany({
    where: {
      projectId: { in: projectIds },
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
  const videos = await db.video.findMany({
    where: { projectId: { in: projectIds } },
    select: { fileAssetId: true, posterAssetId: true },
  });

  return [
    ...feedbackAssets.flatMap(
      ({
        screenshotId,
        screenshotAfterId,
        recordingId,
        audioSegments,
        joinedAudioId,
      }) => [
        screenshotId,
        screenshotAfterId,
        recordingId,
        ...audioSegments.map((segment) => segment.assetId),
        joinedAudioId,
      ],
    ),
    ...videos.flatMap(({ fileAssetId, posterAssetId }) => [
      fileAssetId,
      posterAssetId,
    ]),
  ].filter((id): id is string => id !== null);
}

export type ListProjectAssetIdsOutput = Awaited<
  ReturnType<typeof listProjectAssetIds>
>;
