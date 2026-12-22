import { isTimeZone } from "@/app/_domains/voice/_helpers/is-time-zone";
import { sumUsageByDay } from "@/app/_domains/voice/_helpers/sum-usage-by-day";
import { summarizeTokenUsage } from "@/app/_domains/voice/_helpers/summarize-token-usage";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetUsageOverviewInput } from "./get-usage-overview.schema";

/**
 * What the assistant used in a billing month, over all Projects of an
 * Organization: in all, per day and per Project.
 */
export async function getUsageOverview(
  {
    organizationId,
    from,
    to,
    timeZone,
    userId,
  }: GetUsageOverviewInput & { userId: string },
  db: typeof prisma = prisma,
) {
  if (!isTimeZone(timeZone)) {
    throw new BadRequestError("Unknown time zone.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const [turns, projects] = await Promise.all([
    db.voiceUsage.findMany({
      where: {
        project: { organizationId },
        createdAt: { gte: from, lt: to },
      },
      select: {
        projectId: true,
        createdAt: true,
        model: true,
        inputTokens: true,
        outputTokens: true,
        cacheReadTokens: true,
        cacheCreationTokens: true,
        apiEquivalentUsd: true,
      },
    }),
    db.project.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        domain: true,
        _count: {
          select: {
            feedback: true,
            reviewers: { where: { videoId: null } },
          },
        },
      },
    }),
  ]);

  const rows = turns.map((turn) => ({ ...turn, turns: 1 }));

  return {
    usage: summarizeTokenUsage(rows),
    days: sumUsageByDay({ rows, from, to, timeZone }),
    projects: projects.map(({ id, name, domain, _count }) => {
      const { inputTokens, outputTokens, cost } = summarizeTokenUsage(
        rows.filter((row) => row.projectId === id),
      );
      return {
        id,
        name,
        domain,
        feedbackCount: _count.feedback,
        reviewerCount: _count.reviewers,
        tokens: inputTokens + outputTokens,
        cost,
      };
    }),
  };
}

export type GetUsageOverviewOutput = Awaited<
  ReturnType<typeof getUsageOverview>
>;
