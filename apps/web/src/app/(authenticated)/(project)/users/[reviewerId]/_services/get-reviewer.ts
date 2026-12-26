import {
  formatTicketId,
  getFeedbackTitle,
  readRequestType,
} from "@/app/_domains/feedback";
import {
  FEEDBACK_TITLE_TRANSCRIPT_SELECT,
  readTitleFirstSentence,
} from "@/app/_domains/feedback/_helpers/get-feedback-title";
import { readReviewerPin } from "@/app/_domains/project/_helpers/reviewer-pin";
import { readReviewerEmailState } from "@/app/_domains/status-email";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { prisma } from "@workspace/db";
import { getLatestDate } from "../../_helpers/get-latest-date";
import type { GetReviewerInput } from "./get-reviewer.schema";

/** One Reviewer: who they are, and every Feedback they gave. */
export async function getReviewer(
  { reviewerId, userId }: GetReviewerInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    select: {
      id: true,
      name: true,
      colorSlot: true,
      isActive: true,
      pinEncrypted: true,
      createdAt: true,
      videoId: true,
      email: true,
      emailConfirmedAt: true,
      emailUnsubscribedAt: true,
      isDeveloper: true,
      project: {
        select: { organizationId: true, siteUrl: true, ticketPrefix: true },
      },
      voiceConversations: {
        orderBy: { lastActivityAt: "desc" },
        take: 1,
        select: { lastActivityAt: true },
      },
      _count: { select: { voiceConversations: true } },
      feedback: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          ticketNumber: true,
          createdAt: true,
          comment: true,
          status: true,
          requestType: true,
          recordingDurationMs: true,
          transcript: { select: FEEDBACK_TITLE_TRANSCRIPT_SELECT },
          screenshot: { select: { key: true } },
          screenshotAfter: { select: { key: true } },
        },
      },
    },
  });

  if (!reviewer) {
    throw new NotFoundError("User not found.");
  }

  const membership = await db.member.findFirst({
    where: { organizationId: reviewer.project.organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  return {
    id: reviewer.id,
    name: reviewer.name,
    colorSlot: reviewer.colorSlot,
    isActive: reviewer.isActive,
    createdAt: reviewer.createdAt,
    // They came through the Share link of a Video and have no PIN.
    isFromVideo: reviewer.videoId !== null,
    pin: readReviewerPin(reviewer.pinEncrypted),
    // The team's own view of the Reviewer: the address is shown to Members only.
    email: reviewer.email,
    emailState: readReviewerEmailState(reviewer),
    isDeveloper: reviewer.isDeveloper,
    siteUrl: reviewer.project.siteUrl,
    lastActiveAt: getLatestDate(
      reviewer.feedback[0]?.createdAt ?? null,
      reviewer.voiceConversations[0]?.lastActivityAt ?? null,
    ),
    conversationCount: reviewer._count.voiceConversations,
    feedback: await Promise.all(
      reviewer.feedback.map(async (item) => {
        const picture = item.screenshotAfter ?? item.screenshot;
        return {
          id: item.id,
          ticketId: formatTicketId(
            reviewer.project.ticketPrefix,
            item.ticketNumber,
          ),
          createdAt: item.createdAt,
          title: getFeedbackTitle({
            comment: item.comment,
            recordingDurationMs: item.recordingDurationMs,
            firstSentence: readTitleFirstSentence(item.transcript),
          }),
          status: item.status,
          requestType: readRequestType(item.requestType),
          imageUrl: picture ? await getSignedAssetUrl(picture) : null,
        };
      }),
    ),
  };
}

export type GetReviewerOutput = Awaited<ReturnType<typeof getReviewer>>;
