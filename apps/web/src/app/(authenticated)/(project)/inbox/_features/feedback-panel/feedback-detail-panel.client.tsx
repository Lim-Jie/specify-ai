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
import { ImageOff } from "lucide-react";
import { parseAsBoolean, useQueryState } from "nuqs";
import {
  getElementContext,
  getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import { getSelectionFrame } from "../../_helpers/selection-frame";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { SuggestedChip } from "@/app/_domains/feedback/_components/suggested-chip";
import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { SUGGESTION_NOTICE } from "@/app/_domains/feedback/_helpers/format-suggested-changes";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip";
import { ElementCopyButton } from "./element-copy-button.client";
import { FeedbackPropertiesRail } from "./feedback-properties-rail.client";
import { FeedbackTimeline } from "./feedback-timeline.client";
import { FeedbackTitleText } from "../../_components/feedback-title-text";
import { OriginalRequest } from "./original-request.client";
import { RecordingPlayer } from "./recording-player.client";
import { RecordingRow } from "./recording-row.client";
import { RecordingTranscript } from "./recording-transcript.client";
import { ScreenshotDialog } from "./screenshot-dialog.client";
import { SelectionFrameOverlay } from "./selection-frame-overlay";
import { SuggestedChanges } from "./suggested-changes.client";
import { SuggestionPictures } from "./suggestion-pictures.client";
import { useTrackerLinks } from "./use-tracker-links";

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
  const trackerLinks = useTrackerLinks(projectId);

  if (!feedback) return null;

  const element = getElementContext(feedback);
  const sections = getFeedbackDetailSections(feedback);
  const overlay = renderScreenshotOverlay(feedback);
  const hasElement = sections.elementContext && element.hasContext;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) void setIsPlayerOpen(null);
        onOpenChange(next);
      }}
    >
      <SheetContent
        className="gap-0 overflow-y-auto outline-none sm:max-w-3xl"
        // Focus on the panel itself: on its first control, a badge with a
        // tooltip, it would open the tooltip over the text.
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

        <div className="grid min-h-full md:grid-cols-[1fr_15rem]">
          <div className="flex min-w-0 flex-col gap-5 p-5 pr-12 md:pr-5">
            {feedback.suggestedChanges && (
              <SuggestionPictures
                key={feedback.id}
                beforeUrl={feedback.screenshotUrl}
                afterUrl={feedback.screenshotAfterUrl}
              />
            )}
            {!feedback.suggestedChanges &&
              (feedback.screenshotUrl ? (
                <ScreenshotDialog
                  key={feedback.id}
                  src={feedback.screenshotUrl}
                  overlay={overlay}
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
              ) : (
                <div className="flex items-center justify-center gap-2 rounded-md border border-dashed py-6 text-xs text-muted-foreground">
                  <ImageOff className="size-4 opacity-50" />
                  No screenshot captured
                </div>
              ))}

            <div className="flex flex-col gap-2">
              <TicketId ticketId={feedback.ticketId} />
              <FeedbackTitleText
                className="text-lg leading-snug font-semibold whitespace-pre-wrap"
                descriptionClassName="text-sm whitespace-pre-wrap"
                text={feedback.comment}
                source={feedback.titleSource}
              />
            </div>

            {(feedback.suggestedChanges !== null || hasElement) && (
              <div className="flex flex-wrap items-center gap-2">
                {feedback.suggestedChanges && (
                  <Tooltip>
                    <TooltipTrigger className="w-fit rounded-full">
                      <SuggestedChip />
                    </TooltipTrigger>
                    <TooltipContent>{SUGGESTION_NOTICE}</TooltipContent>
                  </Tooltip>
                )}
                {hasElement && <ElementCopyButton element={element} />}
              </div>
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
              <p className="rounded-md border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
                Narrated recording removed.
              </p>
            )}

            {feedback.suggestedChanges && (
              // Closed again on the next Feedback.
              <SuggestedChanges
                key={`changes-${feedback.id}`}
                changes={feedback.suggestedChanges}
              />
            )}

            {feedback.originalRequest && (
              <OriginalRequest
                // Closed again on the next Feedback. A plain id would clash
                // with the suggestion beside it.
                key={`request-${feedback.id}`}
                text={feedback.originalRequest}
              />
            )}

            <FeedbackTimeline
              key={`timeline-${feedback.id}`}
              feedbackId={feedback.id}
            />
          </div>

          <FeedbackPropertiesRail
            feedback={feedback}
            sections={sections}
            projectId={projectId}
            {...trackerLinks}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
