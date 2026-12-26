import {
  buildPageFilter,
  readSuggestedChanges,
  readTicketId,
} from "@/app/_domains/feedback";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { prisma } from "@workspace/db";
import { formatNarratedRecording } from "../_helpers/format-narrated-recording";

type ListFeedbacksInput = {
  projectId: string;
  /** The page the widget is open on. Omitted → the whole Project. */
  pageUrl?: string;
};

/**
 * The Feedback a Reviewer sees in the widget, newest first, each with its signed
 * screenshot URLs. The caller has already resolved the Project, matched the
 * origin and checked the Reviewer token, so this read applies no access rule of
 * its own.
 */
export async function listFeedbacks({
  projectId,
  pageUrl,
}: ListFeedbacksInput) {
  const page = pageUrl ? buildPageFilter(pageUrl) : null;
  const rows = await prisma.feedback.findMany({
    where: { projectId, ...page?.where },
    orderBy: { createdAt: "desc" },
    // Keep the heavy Diagnostic Trail out of the widget's hot read path, and
    // Custom metadata away from Reviewers (ADR-0018).
    omit: { diagnosticTrail: true, customMetadata: true },
    include: {
      project: { select: { ticketPrefix: true } },
      reviewer: { select: { id: true, name: true } },
      screenshot: { select: { key: true, provider: true, bucket: true } },
      screenshotAfter: { select: { key: true, provider: true, bucket: true } },
    },
  });

  const feedbackList = page ? rows.filter(page.isOnPage) : rows;

  return Promise.all(
    feedbackList.map(async (f) => {
      const suggestedChanges = readSuggestedChanges(f.suggestedChanges);
      const [screenshotUrl, screenshotAfterUrl] = await Promise.all([
        f.screenshot ? getSignedAssetUrl(f.screenshot) : null,
        f.screenshotAfter ? getSignedAssetUrl(f.screenshotAfter) : null,
      ]);
      return {
        id: f.id,
        ticketId: readTicketId(f),
        status: f.status,
        comment: f.comment,
        pageUrl: f.pageUrl,
        clickX: f.clickX,
        clickY: f.clickY,
        selector: f.selector,
        screenshotUrl,
        currentState: f.currentState,
        suggestedChanges: suggestedChanges.length > 0 ? suggestedChanges : null,
        screenshotAfterUrl,
        metadata: f.metadata,
        reviewer: f.reviewer,
        createdAt: f.createdAt,
        narratedRecording: formatNarratedRecording(f),
      };
    }),
  );
}

export type ListFeedbacksOutput = Awaited<ReturnType<typeof listFeedbacks>>;
