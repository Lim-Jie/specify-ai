import { summarizeTokenUsage } from "@/app/_domains/voice/_helpers/summarize-token-usage";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetReviewerUsageInput } from "./get-reviewer-usage.schema";

/** The tokens the assistant used for one Reviewer, and what they come to. */
export async function getReviewerUsage(
  { reviewerId, period, userId }: GetReviewerUsageInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    select: { project: { select: { organizationId: true } } },
  });

  if (!reviewer) {
    throw new NotFoundError("User not found.");
  }

  const { organizationId } = reviewer.project;
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const usage = await db.voiceUsage.groupBy({
    by: ["model"],
    where: {
      conversation: { reviewerId },
      ...(period && { createdAt: { gte: period.from, lt: period.to } }),
    },
    _count: { _all: true, apiEquivalentUsd: true },
    _sum: {
      inputTokens: true,
      outputTokens: true,
      cacheReadTokens: true,
      cacheCreationTokens: true,
      apiEquivalentUsd: true,
    },
  });

  return {
    usage: summarizeTokenUsage(
      usage.map(({ model, _count, _sum }) => ({
        model,
        turns: _count._all,
        inputTokens: _sum.inputTokens ?? 0,
        outputTokens: _sum.outputTokens ?? 0,
        cacheReadTokens: _sum.cacheReadTokens ?? 0,
        cacheCreationTokens: _sum.cacheCreationTokens ?? 0,
        apiEquivalentUsd: _sum.apiEquivalentUsd,
        unpricedTurns: _count._all - _count.apiEquivalentUsd,
      })),
    ),
  };
}

export type GetReviewerUsageOutput = Awaited<
  ReturnType<typeof getReviewerUsage>
>;
