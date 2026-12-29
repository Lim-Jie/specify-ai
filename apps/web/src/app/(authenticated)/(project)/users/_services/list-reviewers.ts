import { readReviewerPin } from "@/app/_domains/project/_helpers/reviewer-pin";
import { readReviewerEmailState } from "@/app/_domains/status-email";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { getLatestDate } from "../_helpers/get-latest-date";
import { summarizeReviewerActivity } from "../_helpers/summarize-reviewer-activity";
import type { ListReviewersInput } from "./list-reviewers.schema";

export async function listReviewers(
  { projectId, userId }: ListReviewersInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const project = await db.project.findUnique({ where: { id: projectId } });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  // Membership in the Project's Organization needs the loaded Project, so the
  // denial lives here rather than at the transport edge.
  const membership = await db.member.findFirst({
    where: { organizationId: project.organizationId, userId },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const [reviewers, conversations, usage] = await Promise.all([
    // Reviewers that came through a Share link belong to their Video, not here.
    db.reviewer.findMany({
      where: { projectId, videoId: null },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { feedback: true } },
        feedback: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
      },
    }),
    db.voiceConversation.findMany({
      where: { projectId },
      select: {
        id: true,
        reviewerId: true,
        status: true,
        lastActivityAt: true,
      },
    }),
    db.voiceUsage.groupBy({
      by: ["conversationId"],
      where: { projectId },
      _sum: { apiEquivalentUsd: true },
      _count: { _all: true, apiEquivalentUsd: true },
    }),
  ]);

  const activity = summarizeReviewerActivity(
    conversations,
    new Map(
      usage.map(({ conversationId, _sum, _count }) => [
        conversationId,
        {
          cost: _sum.apiEquivalentUsd ?? 0,
          turns: _count._all,
          unpricedTurns: _count._all - _count.apiEquivalentUsd,
        },
      ]),
    ),
  );

  // The stored hashes stay on the server.
  return reviewers.map((r) => {
    const talks = activity.get(r.id);
    const lastFeedbackAt = r.feedback[0]?.createdAt ?? null;
    const lastTalkAt = talks?.lastActivityAt ?? null;
    return {
      id: r.id,
      name: r.name,
      colorSlot: r.colorSlot,
      isActive: r.isActive,
      isDeveloper: r.isDeveloper,
      emailState: readReviewerEmailState(r),
      pin: readReviewerPin(r.pinEncrypted),
      createdAt: r.createdAt,
      feedbackCount: r._count.feedback,
      conversationCount: talks?.conversationCount ?? 0,
      cost: talks?.cost ?? 0,
      turns: talks?.turns ?? 0,
      unpricedTurns: talks?.unpricedTurns ?? 0,
      lastActiveAt: getLatestDate(lastFeedbackAt, lastTalkAt),
      openConversationAt: talks?.openConversationAt ?? null,
    };
  });
}

export type ListReviewersOutput = Awaited<ReturnType<typeof listReviewers>>;
