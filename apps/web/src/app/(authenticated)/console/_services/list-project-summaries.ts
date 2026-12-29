import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { ListProjectSummariesInput } from "./list-project-summaries.schema";

const NO_USAGE = { tokens: 0, cost: 0, turns: 0, unpricedTurns: 0 };

/**
 * Every Project of an Organization, with its comments, its users, and what
 * the assistant used in a billing month.
 */
export async function listProjectSummaries(
  {
    organizationId,
    from,
    to,
    userId,
  }: ListProjectSummariesInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const [projects, usage] = await Promise.all([
    db.project.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        siteUrl: true,
        _count: {
          select: {
            feedback: true,
            // Reviewers that came through a Share link belong to their Video.
            reviewers: { where: { videoId: null } },
          },
        },
      },
    }),
    db.voiceUsage.groupBy({
      by: ["projectId"],
      where: {
        project: { organizationId },
        createdAt: { gte: from, lt: to },
      },
      _sum: {
        inputTokens: true,
        outputTokens: true,
        cacheReadTokens: true,
        cacheCreationTokens: true,
        apiEquivalentUsd: true,
      },
      _count: { _all: true, apiEquivalentUsd: true },
    }),
  ]);

  const usageByProject = new Map(
    usage.map(({ projectId, _sum, _count }) => [
      projectId,
      {
        // Cached tokens count, as on the Usage page.
        tokens:
          (_sum.inputTokens ?? 0) +
          (_sum.cacheReadTokens ?? 0) +
          (_sum.cacheCreationTokens ?? 0) +
          (_sum.outputTokens ?? 0),
        cost: _sum.apiEquivalentUsd ?? 0,
        turns: _count._all,
        unpricedTurns: _count._all - _count.apiEquivalentUsd,
      },
    ]),
  );

  return projects.map(({ id, name, siteUrl, _count }) => ({
    id,
    name,
    siteUrl,
    feedbackCount: _count.feedback,
    reviewerCount: _count.reviewers,
    ...(usageByProject.get(id) ?? NO_USAGE),
  }));
}

export type ListProjectSummariesOutput = Awaited<
  ReturnType<typeof listProjectSummaries>
>;
