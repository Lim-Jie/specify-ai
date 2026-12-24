import type { ScreenshotKind } from "@/app/_domains/integration/_helpers/screenshot-link";
import { prisma } from "@workspace/db";

/**
 * The stored screenshot of one kind of a Feedback, or null when the Feedback
 * or that screenshot is gone: a deleted Feedback takes its links with it.
 */
export async function findFeedbackScreenshot(
  { feedbackId, kind }: { feedbackId: string; kind: ScreenshotKind },
  db: typeof prisma = prisma,
) {
  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      screenshot: { select: { key: true } },
      screenshotAfter: { select: { key: true } },
    },
  });
  if (!feedback) return null;

  return kind === "after" ? feedback.screenshotAfter : feedback.screenshot;
}

export type FindFeedbackScreenshotOutput = Awaited<
  ReturnType<typeof findFeedbackScreenshot>
>;
