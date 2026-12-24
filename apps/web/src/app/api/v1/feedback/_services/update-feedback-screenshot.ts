import { inngest } from "@/server/inngest";
import {
  buildEvent,
  feedbackScreenshotAttachedEvent,
} from "@/server/inngest/events";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { prisma } from "@workspace/db";

type UpdateFeedbackScreenshotInput = {
  feedbackId: string;
  /** The Asset `createFeedbackScreenshot` stored the image under. */
  screenshotId: string;
};

/**
 * Points a Feedback at the Asset just stored, tells a function holding back an
 * Issue for it, and answers with the signed URL the widget displays. The URL
 * comes from the row the write returns rather than from the input, so a
 * Feedback that comes back without its Asset answers with no URL instead of
 * failing.
 */
export async function updateFeedbackScreenshot({
  feedbackId,
  screenshotId,
}: UpdateFeedbackScreenshotInput) {
  const updated = await prisma.feedback.update({
    where: { id: feedbackId },
    data: { screenshotId },
    include: {
      screenshot: { select: { key: true, provider: true, bucket: true } },
    },
  });

  // Fire-and-forget: a failed send never fails the upload, and an automatic
  // Issue held back for this Screenshot goes out at the end of its delay.
  inngest
    .send(buildEvent(feedbackScreenshotAttachedEvent, { feedbackId }))
    .catch((error: unknown) => {
      console.error(
        `[feedback] feedback/screenshot-attached for ${feedbackId} not sent:`,
        error,
      );
    });

  const screenshotUrl = updated.screenshot
    ? await getSignedAssetUrl(updated.screenshot)
    : null;

  return { screenshotUrl };
}

export type UpdateFeedbackScreenshotOutput = Awaited<
  ReturnType<typeof updateFeedbackScreenshot>
>;
