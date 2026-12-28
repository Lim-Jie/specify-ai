import { isTimeZone } from "@/app/_domains/voice/_helpers/is-time-zone";
import { sumUsageByDay } from "@/app/_domains/voice/_helpers/sum-usage-by-day";
import { summarizeTokenUsage } from "@/app/_domains/voice/_helpers/summarize-token-usage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetProjectUsageInput } from "./get-project-usage.schema";

/**
 * What the assistant used in a billing month, or in the last days, for everyone
 * in a Project, in all and per day.
 */
export async function getProjectUsage(
  {
    projectId,
    from,
    to,
    timeZone,
    userId,
  }: GetProjectUsageInput & { userId: string },
  db: typeof prisma = prisma,
) {
  if (!isTimeZone(timeZone)) {
    throw new BadRequestError("Unknown time zone.");
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const { organizationId } = project;
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const turns = await db.voiceUsage.findMany({
    where: { projectId, createdAt: { gte: from, lt: to } },
    select: {
      createdAt: true,
      model: true,
      inputTokens: true,
      outputTokens: true,
      cacheReadTokens: true,
      cacheCreationTokens: true,
      apiEquivalentUsd: true,
    },
  });

  const rows = turns.map((turn) => ({ ...turn, turns: 1 }));

  return {
    usage: summarizeTokenUsage(rows),
    days: sumUsageByDay({ rows, from, to, timeZone }),
  };
}

export type GetProjectUsageOutput = Awaited<ReturnType<typeof getProjectUsage>>;
