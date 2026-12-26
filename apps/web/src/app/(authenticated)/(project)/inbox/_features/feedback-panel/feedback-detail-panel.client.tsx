"use client";

import { SelectionMarker } from "@/app/_domains/video/_components/selection-marker";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { mapSelectionToBox } from "@/app/_domains/video/_helpers/map-selection-to-box";
import { readVideoSelection } from "@/app/_domains/video/_helpers/read-video-selection";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@workspace/ui/components/sheet";
import { cn } from "@workspace/ui/lib/utils";
import { parseAsBoolean, useQueryState } from "nuqs";
import { getFeedbackDetailSections } from "../../_helpers/feedback-detail";
import { getSelectionFrame } from "../../_helpers/selection-frame";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { AddFeedbackComment } from "./add-feedback-comment.client";
import { FeedbackMoreInfo } from "./feedback-more-info.client";
import { FeedbackPropertiesRail } from "./feedback-properties-rail.client";
import { FeedbackTitleText } from "../../_components/feedback-title-text";
import { RecordingPlayer } from "./recording-player.client";
import { RecordingRow } from "./recording-row.client";
import { RecordingTranscript } from "./recording-transcript.client";
import { ScreenshotDialog } from "./screenshot-dialog.client";
import { SelectionFrameOverlay } from "./selection-frame-overlay";
import { SuggestionPictures } from "./suggestion-pictures.client";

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

type FeedbackDetailPanelProps = {
  feedback: FeedbackItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
};

export function FeedbackDetailPanel({
  feedback,
  open,
  onOpenChange,
  projectId,
}: FeedbackDetailPanelProps) {
  // Beside `feedbackId` in the address, so a link can land on the player.
  const [isPlayerOpen, setIsPlayerOpen] = useQueryState(
    "player",
    parseAsBoolean.withDefault(false),
  );

  if (!feedback) return null;

  const sections = getFeedbackDetailSections(feedback);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) void setIsPlayerOpen(null);
        onOpenChange(next);
      }}
    >
      <SheetContent
        className="w-full gap-0 overflow-y-auto outline-none sm:w-3/4 sm:max-w-3xl lg:max-w-4xl"
        // Focus on the panel itself: its first control can sit below a long
        // text, which the focus would scroll past.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <SheetTitle className="sr-only">
          Feedback {feedback.ticketId}
        </SheetTitle>
        <SheetDescription className="sr-only">
          View and manage feedback details
        </SheetDescription>

        <div
          className={cn(
            "h-1 w-full shrink-0",
            getFeedbackStatusAppearance(feedback.status).swatchClassName,
          )}
        />

        {/* On a wide screen the comment box sits under the Feedback, and the
            properties and Activity fill the column beside them. */}
        <div className="grid grow content-start lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr_auto]">
          <div className="flex min-w-0 flex-col gap-5 p-5">
            <div className="flex flex-col gap-2 pr-8 lg:pr-0">
              <TicketId ticketId={feedback.ticketId} />
              <FeedbackTitleText
                className="text-lg leading-snug font-semibold break-words whitespace-pre-wrap"
                descriptionClassName="text-sm break-words whitespace-pre-wrap"
                text={feedback.comment}
                source={feedback.titleSource}
              />
            </div>

            {feedback.suggestedChanges && (
              <SuggestionPictures
                key={feedback.id}
                beforeUrl={feedback.screenshotUrl}
                afterUrl={feedback.screenshotAfterUrl}
              />
            )}
            {!feedback.suggestedChanges && feedback.screenshotUrl && (
              <ScreenshotDialog
                key={feedback.id}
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
                  onPlay={() => void setIsPlayerOpen(true)}
                />
                {feedback.recording.form === "narrated" && (
                  <RecordingTranscript
                    key={feedback.id}
                    feedbackId={feedback.id}
                  />
                )}
                <RecordingPlayer
                  feedbackId={feedback.id}
                  projectId={projectId}
                  selectionFrame={getSelectionFrame(feedback.metadata)}
                  open={isPlayerOpen}
                  onOpenChange={(next) => void setIsPlayerOpen(next || null)}
                />
              </>
            )}

            {feedback.narratedRecordingRemoved && (
              <p className="text-sm text-muted-foreground">
                Narrated recording removed.
              </p>
            )}
          </div>

          <FeedbackPropertiesRail
            feedback={feedback}
            sections={sections}
            className="flex min-w-0 flex-col gap-5 border-t bg-muted/30 p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-t-0 lg:border-l lg:pt-12"
          />

          <div className="min-w-0 border-t p-5 lg:border-t-0 lg:pt-0">
            <AddFeedbackComment key={feedback.id} feedbackId={feedback.id} />
          </div>

          <FeedbackMoreInfo
            // Closed again on the next Feedback.
            key={feedback.id}
            feedback={feedback}
            sections={sections}
            projectId={projectId}
            className="min-w-0 border-t lg:col-span-2"
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
