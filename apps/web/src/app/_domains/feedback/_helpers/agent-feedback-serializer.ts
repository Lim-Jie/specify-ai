import type { CustomMetadata, DiagnosticTrail } from "@workspace/widget-core";
import { readTitleFirstSentence } from "./get-feedback-title";
import { summarizeFeedbackRecording } from "./read-cached-recording-steps";
import { readFeedbackSelection } from "./read-feedback-selection";
import { readSuggestedChanges } from "./suggested-changes";
import { readTicketId } from "./ticket-id";

/**
 * The JSON shape of a Feedback for an agent: one serializer for the agent API
 * listing and the dashboard export, so both surfaces hand out the same keys.
 */

type FeedbackRow = {
  id: string;
  ticketNumber: number;
  project: { ticketPrefix: string };
  status: string;
  comment: string;
  videoId: string | null;
  pageUrl: string | null;
  startMs: number | null;
  endMs: number | null;
  frameX: number | null;
  frameY: number | null;
  frameWidth: number | null;
  frameHeight: number | null;
  selector: string | null;
  clickX: number | null;
  clickY: number | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  browserName: string | null;
  browserVersion: string | null;
  os: string | null;
  metadata: unknown;
  diagnosticTrail: unknown;
  customMetadata: unknown;
  requestType?: string | null;
  originalRequest?: string | null;
  currentState?: string | null;
  suggestedChanges?: unknown;
  reviewer: { name: string };
  createdAt: Date;
};

type VideoRow = {
  id: string;
  title: string;
  filename: string;
  durationMs: number | null;
  width: number | null;
  height: number | null;
};

export function toAgentFeedbackItem(
  f: FeedbackRow,
  screenshotUrl: string | null,
  screenshotAfterUrl: string | null = null,
) {
  const isVideoFeedback = f.videoId !== null;
  const suggestedChanges = readSuggestedChanges(f.suggestedChanges);

  return {
    id: f.id,
    // The short, human ID, such as `ACM-12`; `id` stays the key every route takes.
    ticketId: readTicketId(f),
    status: f.status,
    // The note as written: never the fallback label, never a spoken sentence.
    comment: f.comment,
    // Frontend, backend or both; null when nobody classified the Feedback.
    requestType: f.requestType,
    // What the Reviewer said to the voice assistant, in their own words.
    originalRequest: f.originalRequest,
    // How it is now, where `comment` says how it should be.
    currentState: f.currentState,
    videoId: f.videoId,
    pageUrl: f.pageUrl,
    selection: readFeedbackSelection(f),
    selector: f.selector,
    clickX: f.clickX,
    clickY: f.clickY,
    viewportWidth: f.viewportWidth,
    viewportHeight: f.viewportHeight,
    browserName: f.browserName,
    browserVersion: f.browserVersion,
    os: f.os,
    screenshotUrl,
    // The page with the suggested changes applied; `screenshotUrl` is the page
    // before them.
    screenshotAfterUrl,
    // What the Reviewer liked when the voice assistant tried it: a
    // recommendation with its exact values. Null when there is none.
    suggestedChanges: suggestedChanges.length > 0 ? suggestedChanges : null,
    // The Widget's page context has no counterpart on a video Feedback.
    metadata: isVideoFeedback
      ? null
      : (f.metadata as Record<string, unknown> | null),
    diagnosticTrail: isVideoFeedback
      ? null
      : (f.diagnosticTrail as DiagnosticTrail | null),
    customMetadata: isVideoFeedback
      ? null
      : (f.customMetadata as CustomMetadata | null),
    reviewerName: f.reviewer.name,
    createdAt: f.createdAt,
  };
}

type FeedbackListRow = FeedbackRow &
  Parameters<typeof summarizeFeedbackRecording>[0] & {
    recordingForm: string | null;
    transcript: { state: string; firstSentence: string } | null;
  };

/**
 * One Feedback of a listing: the item of {@link toAgentFeedbackItem} with a
 * summary of its Recording. The agent API listing and the Webhook event payload
 * both compose it here, so the two cannot drift.
 */
export function toAgentFeedbackListItem(
  f: FeedbackListRow,
  screenshotUrl: string | null,
  screenshotAfterUrl: string | null = null,
) {
  const item = toAgentFeedbackItem(f, screenshotUrl, screenshotAfterUrl);
  const narrated = f.recordingForm === "narrated";
  const summary = summarizeFeedbackRecording(f);
  return {
    ...item,
    // A narrated Trail can weigh 256 KB: a listing leaves it to
    // get_feedback, also once the Recording was removed.
    diagnosticTrail: narrated ? null : item.diagnosticTrail,
    recording: summary
      ? {
          ...summary,
          form: narrated ? ("narrated" as const) : ("automatic" as const),
          // The stored first sentence only, never the sentences (ADR-0028).
          firstSentence: narrated ? readTitleFirstSentence(f.transcript) : null,
        }
      : null,
  };
}

/** What an agent needs to turn normalized coordinates into pixels. */
export function toAgentVideoBlock(video: VideoRow) {
  return {
    id: video.id,
    title: video.title,
    filename: video.filename,
    durationMs: video.durationMs,
    width: video.width,
    height: video.height,
  };
}
