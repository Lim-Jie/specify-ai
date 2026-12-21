import { readSuggestedChanges } from "@/app/_domains/feedback";
import { inngest } from "@/server/inngest";
import { buildEvent, feedbackCreatedEvent } from "@/server/inngest/events";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { normalizeCustomMetadata } from "@workspace/widget-core";
import { prisma } from "@workspace/db";
import type { CreateFeedbackInput } from "./create-feedback.schema";

type CreateFeedbackServiceInput = {
  projectId: string;
  reviewerId: string;
  /** Set only when the widget sent a screenshot and its upload succeeded. */
  screenshotId?: string;
  /** The page with the suggested changes, under the same condition. */
  screenshotAfterId?: string;
  data: CreateFeedbackInput;
};

/**
 * Records a Feedback a Reviewer submitted through the widget and announces it
 * to the Integrations. The caller has already resolved the Project, matched the
 * origin, checked the Reviewer token and the Plan limit, so this write applies
 * no access rule of its own.
 */
export async function createFeedback({
  projectId,
  reviewerId,
  screenshotId,
  screenshotAfterId,
  data,
}: CreateFeedbackServiceInput) {
  const customMetadata = data.customMetadata
    ? normalizeCustomMetadata(data.customMetadata).customMetadata
    : {};

  const voiceConversation = data.voiceConversationId
    ? await prisma.voiceConversation.findFirst({
        where: { id: data.voiceConversationId, projectId, reviewerId },
        select: { id: true },
      })
    : null;

  const feedback = await prisma.feedback.create({
    data: {
      projectId,
      reviewerId,
      comment: data.comment,
      pageUrl: data.pageUrl,
      clickX: data.clickX,
      clickY: data.clickY,
      selector: data.selector,
      browserName: data.browserName,
      browserVersion: data.browserVersion,
      os: data.os,
      viewportWidth: data.viewportWidth,
      viewportHeight: data.viewportHeight,
      metadata: data.metadata,
      diagnosticTrail: data.diagnosticTrail,
      // Left unset (stored as null) when no pair survives normalisation.
      customMetadata:
        Object.keys(customMetadata).length > 0 ? customMetadata : undefined,
      screenshotId,
      screenshotAfterId,
      // Left unset (stored as null) when the list is empty.
      suggestedChanges: data.suggestedChanges?.length
        ? data.suggestedChanges
        : undefined,
      requestType: data.requestType,
      originalRequest: data.originalRequest,
      // Left unset (stored as null) when it is blank.
      currentState: data.currentState?.length ? data.currentState : undefined,
      voiceConversationId: voiceConversation?.id,
    },
    include: {
      reviewer: { select: { id: true, name: true } },
      screenshot: { select: { key: true, provider: true, bucket: true } },
      screenshotAfter: { select: { key: true, provider: true, bucket: true } },
    },
  });

  // Fire-and-forget: a Tracker or a Notification channel that is slow or down
  // must not hold up the widget's answer.
  inngest
    .send(
      buildEvent(feedbackCreatedEvent, {
        feedbackId: feedback.id,
        ...(data.recordingFollows && { recordingFollows: true }),
      }),
    )
    .catch(() => {});

  const suggestedChanges = readSuggestedChanges(feedback.suggestedChanges);
  const [screenshotUrl, screenshotAfterUrl] = await Promise.all([
    feedback.screenshot ? getSignedAssetUrl(feedback.screenshot) : null,
    feedback.screenshotAfter
      ? getSignedAssetUrl(feedback.screenshotAfter)
      : null,
  ]);

  return {
    id: feedback.id,
    status: feedback.status,
    comment: feedback.comment,
    pageUrl: feedback.pageUrl,
    clickX: feedback.clickX,
    clickY: feedback.clickY,
    selector: feedback.selector,
    screenshotUrl,
    currentState: feedback.currentState,
    suggestedChanges: suggestedChanges.length > 0 ? suggestedChanges : null,
    screenshotAfterUrl,
    metadata: feedback.metadata,
    reviewer: feedback.reviewer,
    createdAt: feedback.createdAt,
  };
}

export type CreateFeedbackOutput = Awaited<ReturnType<typeof createFeedback>>;
