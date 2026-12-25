import {
  FeedbackStatusEnum,
  type FeedbackStatus,
  OPEN_FEEDBACK_STATUSES,
} from "@/app/_domains/feedback";
import { prisma } from "@workspace/db";
import { nonInternalOrganizationWhere } from "@/app/_domains/organization";

const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// Open work nobody has started: New, or approved and waiting.
const PENDING_STATUSES = OPEN_FEEDBACK_STATUSES.filter(
  (status) => status !== "in_progress",
);

const nonInternalFeedbackWhere = {
  project: { organization: nonInternalOrganizationWhere },
};

type GetFeedbackOverviewInput = {
  now: Date;
};

export async function getFeedbackOverview({ now }: GetFeedbackOverviewInput) {
  const windowStart = new Date(now.getTime() - WINDOW_MS);
  const previousWindowStart = new Date(now.getTime() - 2 * WINDOW_MS);

  const countReceived = (gte: Date, lt: Date) =>
    prisma.feedback.count({
      where: { ...nonInternalFeedbackWhere, createdAt: { gte, lt } },
    });

  const countByStatus = (...statuses: FeedbackStatus[]) =>
    prisma.feedback.count({
      where: { ...nonInternalFeedbackWhere, status: { in: statuses } },
    });

  const [
    received,
    previousReceived,
    pending,
    rejected,
    resolved,
    archived,
    onWebsites,
    onVideos,
  ] = await Promise.all([
    countReceived(windowStart, now),
    countReceived(previousWindowStart, windowStart),
    countByStatus(...PENDING_STATUSES),
    countByStatus(FeedbackStatusEnum.enum.rejected),
    countByStatus(FeedbackStatusEnum.enum.resolved),
    // Archived is stored as `closed` (see CONTEXT.md).
    countByStatus(FeedbackStatusEnum.enum.closed),
    // A Feedback with a `videoId` is a video Feedback, any other a page
    // Feedback left on a website (ADR-0020).
    prisma.feedback.count({
      where: { ...nonInternalFeedbackWhere, videoId: null },
    }),
    prisma.feedback.count({
      where: { ...nonInternalFeedbackWhere, videoId: { not: null } },
    }),
  ]);

  return {
    received: { current: received, previous: previousReceived },
    pending,
    rejected,
    resolved,
    archived,
    bySource: { onWebsites, onVideos },
  };
}

export type GetFeedbackOverviewOutput = Awaited<
  ReturnType<typeof getFeedbackOverview>
>;
