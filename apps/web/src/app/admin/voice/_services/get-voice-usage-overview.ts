import { prisma } from "@workspace/db";
import { sumVoiceUsage } from "../_helpers/sum-voice-usage";
import { startOfUsagePeriod } from "../_helpers/usage-periods";
import type { GetVoiceUsageOverviewInput } from "./get-voice-usage-overview.schema";

/** What the assistant used in the period, per Project and for the instance. */
export async function getVoiceUsageOverview(
  { period }: GetVoiceUsageOverviewInput,
  db: typeof prisma = prisma,
) {
  const createdAt = { gte: startOfUsagePeriod(period, new Date()) };

  const [usage, conversations] = await Promise.all([
    db.voiceUsage.groupBy({
      by: ["projectId"],
      where: { createdAt },
      _count: { _all: true, firstTextMs: true },
      _sum: {
        inputTokens: true,
        outputTokens: true,
        cacheReadTokens: true,
        cacheCreationTokens: true,
        apiEquivalentUsd: true,
        firstTextMs: true,
      },
    }),
    db.voiceConversation.groupBy({
      by: ["projectId"],
      where: { usage: { some: { createdAt } } },
      _count: { _all: true },
    }),
  ]);

  const projects = await db.project.findMany({
    where: { id: { in: usage.map(({ projectId }) => projectId) } },
    select: { id: true, name: true, organization: { select: { name: true } } },
  });
  const projectsById = new Map(
    projects.map((project) => [project.id, project]),
  );
  const conversationsByProject = new Map(
    conversations.map(({ projectId, _count }) => [projectId, _count._all]),
  );

  const rows = usage
    .map(({ projectId, _count, _sum }) => ({
      projectId,
      projectName: projectsById.get(projectId)?.name ?? "Deleted project",
      organizationName: projectsById.get(projectId)?.organization.name ?? null,
      conversations: conversationsByProject.get(projectId) ?? 0,
      turns: _count._all,
      inputTokens:
        (_sum.inputTokens ?? 0) +
        (_sum.cacheReadTokens ?? 0) +
        (_sum.cacheCreationTokens ?? 0),
      outputTokens: _sum.outputTokens ?? 0,
      apiEquivalentUsd: _sum.apiEquivalentUsd ?? 0,
      spokenTurns: _count.firstTextMs,
      firstTextMs: _sum.firstTextMs ?? 0,
    }))
    .sort((a, b) => b.turns - a.turns);

  return { projects: rows, total: sumVoiceUsage(rows) };
}

export type GetVoiceUsageOverviewOutput = Awaited<
  ReturnType<typeof getVoiceUsageOverview>
>;
