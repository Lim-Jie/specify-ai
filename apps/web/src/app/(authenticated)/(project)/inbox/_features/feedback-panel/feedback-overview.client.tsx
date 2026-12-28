"use client";

import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { SelectionMarker } from "@/app/_domains/video/_components/selection-marker";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { mapSelectionToBox } from "@/app/_domains/video/_helpers/map-selection-to-box";
import { readVideoSelection } from "@/app/_domains/video/_helpers/read-video-selection";
import { FeedbackTitleText } from "../../_components/feedback-title-text";
import { hasLinkedIssues } from "../../_helpers/has-linked-issues";
import { getSelectionFrame } from "../../_helpers/selection-frame";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { CopyFeedbackMarkdown } from "./copy-feedback-markdown.client";
import { FeedbackSourceLine } from "./feedback-source-line.client";
import { FeedbackTextForm } from "./feedback-text-form.client";
import { RecordingPlayer } from "./recording-player.client";
import { RecordingRow } from "./recording-row.client";
import { RecordingTranscript } from "./recording-transcript.client";
import { ScreenshotDialog } from "./screenshot-dialog.client";
import { SelectionFrameOverlay } from "./selection-frame-overlay";
import { SuggestionPictures } from "./suggestion-pictures.client";
import type { FeedbackTextFormState } from "./use-feedback-text-form";

type FeedbackItem = ListFeedbackOutput[number];

// The captured frame is shown at its own aspect ratio, so the image box is the
// frame and the normalized Selection maps onto it as is.
const UNIT_BOX = { width: 1, height: 1 };

// Null when the Feedback marks nothing, so the switch is not offered.
function renderScreenshotOverlay(feedback: FeedbackItem) {
  if (feedback.videoId === null) {
    const frame = getSelectionFrame(feedback.metadata);
    return frame ? <SelectionFrameOverlay frame={frame} /> : null;
  }

  const geometry = mapSelectionToBox(
    readVideoSelection(feedback),
    UNIT_BOX,
    UNIT_BOX,
  );
  return geometry ? (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <SelectionMarker geometry={geometry} />
    </div>
  ) : null;
}

type FeedbackOverviewProps = {
  feedback: FeedbackItem;
  projectId: string;
  textForm: FeedbackTextFormState;
  isLargeScreen: boolean;
  onViewConversation: () => void;
  isPlayerOpen: boolean;
  onPlayerOpenChange: (open: boolean) => void;
};

/** What was said and shown: the text, the pictures and the Recording. */
export function FeedbackOverview({
  feedback,
  projectId,
  textForm,
  isLargeScreen,
  onViewConversation,
  isPlayerOpen,
  onPlayerOpenChange,
}: FeedbackOverviewProps) {
  const heading = (
    // The button is taller than the key: the margins give back that height, and
    // keep it clear of the tabs above.
    <div className="flex items-center justify-between gap-3 lg:-mt-1 lg:-mb-2">
      <TicketId ticketId={feedback.ticketId} />
      {isLargeScreen && (
        <CopyFeedbackMarkdown
          projectId={projectId}
          feedbackId={feedback.id}
          isIconOnly
        />
      )}
    </div>
  );

  return (
    <>
      {textForm.isEditing ? (
        <div className="flex flex-col gap-3">
          {heading}
          <FeedbackTextForm
            textForm={textForm}
            hasLinkedIssues={hasLinkedIssues(feedback)}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2 pr-8 lg:pr-0">
          {heading}
          <FeedbackTitleText
            className="text-lg leading-snug font-semibold break-words whitespace-pre-wrap"
            descriptionClassName="text-sm break-words whitespace-pre-wrap"
            text={feedback.comment}
            source={feedback.titleSource}
          />
        </div>
      )}

      {isLargeScreen && (
        <FeedbackSourceLine
          feedback={feedback}
          onViewConversation={onViewConversation}
        />
      )}

      {feedback.suggestedChanges && (
        <SuggestionPictures
          beforeUrls={feedback.screenshotUrl ? [feedback.screenshotUrl] : []}
          afterUrls={
            feedback.screenshotAfterUrl ? [feedback.screenshotAfterUrl] : []
          }
        />
      )}
      {!feedback.suggestedChanges && feedback.screenshotUrl && (
        <ScreenshotDialog
          src={feedback.screenshotUrl}
          overlay={renderScreenshotOverlay(feedback)}
          // These pictures mark the element themselves.
          isOverlayShownAtFirst={
            feedback.voiceConversationId === null &&
            feedback.metadata?.screenshotFocused !== true
          }
          badge={
            feedback.videoId !== null && feedback.startMs !== null ? (
              <span className="absolute top-2 left-2 rounded border bg-background/90 px-1.5 py-0.5 font-mono text-xs text-foreground tabular-nums">
                {formatFeedbackTime(feedback.startMs, feedback.endMs)}
              </span>
            ) : undefined
          }
        />
      )}

      {feedback.recording && (
        <>
          <RecordingRow
            feedbackId={feedback.id}
            durationMs={feedback.recording.durationMs}
            form={feedback.recording.form}
            onPlay={() => onPlayerOpenChange(true)}
          />
          {feedback.recording.form === "narrated" && (
            <RecordingTranscript feedbackId={feedback.id} />
          )}
          <RecordingPlayer
            feedbackId={feedback.id}
            projectId={projectId}
            selectionFrame={getSelectionFrame(feedback.metadata)}
            open={isPlayerOpen}
            onOpenChange={onPlayerOpenChange}
          />
        </>
      )}

      {feedback.narratedRecordingRemoved && (
        <p className="text-sm text-muted-foreground">
          Narrated recording removed.
        </p>
      )}
    </>
  );
}
