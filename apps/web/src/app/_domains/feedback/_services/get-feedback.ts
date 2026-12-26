import { toAgentFeedbackItem } from "../_helpers/agent-feedback-serializer";
import { feedbackReferenceWhere } from "../_helpers/ticket-id";
import { NotFoundError } from "@/server/errors/domain-errors";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { isTranscriptionEnabled } from "@/server/transcription/config";
import { prisma } from "@workspace/db";
import { refreshFeedbackRecording } from "./refresh-feedback-recording";

type GetFeedbackInput = {
  /** The Feedback's id, or its ticket ID such as `ACM-12`. */
  feedbackId: string;
  /** The Projects the caller may read: the read's whole scope. */
  projectIds: string[];
};

/**
 * One Feedback as the agent surface hands it out, page or Video alike: the
 * listing's item plus `recording`, its form, its steps derived on the first
 * read and cached after, and the transcript of a narrated one. The agent route and the inbox copy share it, so the two
 * documents never disagree.
 */
export async function getFeedback(
  { feedbackId, projectIds }: GetFeedbackInput,
  db: typeof prisma = prisma,
) {
  const matches = await db.feedback.findMany({
    where: {
      ...feedbackReferenceWhere(feedbackId),
      projectId: { in: projectIds },
    },
    // Two answers mean a ticket ID whose prefix two Projects share.
    take: 2,
    include: {
      project: { select: { ticketPrefix: true } },
      reviewer: { select: { name: true } },
      video: { select: { title: true } },
      screenshot: { select: { key: true, provider: true, bucket: true } },
      screenshotAfter: { select: { key: true, provider: true, bucket: true } },
      recording: { select: { key: true } },
      transcript: { select: { state: true, language: true, sentences: true } },
    },
  });

  const feedback = matches.length === 1 ? matches[0] : undefined;
  if (!feedback) {
    // No period: this copy is the published agent API contract.
    throw new NotFoundError("Feedback not found");
  }

  const instanceTranscribes = isTranscriptionEnabled();
  const [screenshotUrl, screenshotAfterUrl, recording] = await Promise.all([
    feedback.screenshot ? getSignedAssetUrl(feedback.screenshot) : null,
    feedback.screenshotAfter
      ? getSignedAssetUrl(feedback.screenshotAfter)
      : null,
    refreshFeedbackRecording(feedback, db, instanceTranscribes),
  ]);

  return {
    item: {
      ...toAgentFeedbackItem(feedback, screenshotUrl, screenshotAfterUrl),
      recording,
    },
    // Not part of the JSON item: the Markdown rendering names the Video.
    videoTitle: feedback.video?.title ?? null,
    // Not part of the JSON item either: the Markdown rendering tells an
    // instance that does not transcribe from a Recording with no transcript.
    instanceTranscribes,
    // Nor this: the Markdown rendering says the team removed the Recording.
    narratedRecordingRemoved:
      feedback.recordingForm === "narrated" && recording === null,
  };
}

export type GetFeedbackOutput = Awaited<ReturnType<typeof getFeedback>>;
