"use client";

import { FeedbackStatusName } from "@/app/_domains/feedback/_components/feedback-status-name";
import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { SelectionMarker } from "@/app/_domains/video/_components/selection-marker";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { mapSelectionToBox } from "@/app/_domains/video/_helpers/map-selection-to-box";
import { readVideoSelection } from "@/app/_domains/video/_helpers/read-video-selection";
import { cn } from "@workspace/ui/lib/utils";

import type { GetVideoOutput } from "../_services/get-video";

// The thumbnail box is 16:9 whatever the Video's shape; the frame is
// letterboxed inside it and the Selection follows.
const THUMBNAIL_BOX = { width: 16, height: 9 };

type VideoFeedbackCardProps = {
  feedback: GetVideoOutput["feedback"][number];
  frame: { width: number; height: number };
  isActive: boolean;
  onSelect: () => void;
};

export function VideoFeedbackCard({
  feedback,
  frame,
  isActive,
  onSelect,
}: VideoFeedbackCardProps) {
  const geometry = mapSelectionToBox(
    readVideoSelection(feedback),
    frame,
    THUMBNAIL_BOX,
  );

  return (
    <button
      id={`feedback-${feedback.id}`}
      type="button"
      onClick={onSelect}
      aria-pressed={isActive}
      className={cn(
        "flex w-full cursor-pointer items-start gap-4 p-4 text-left ring-ring transition-colors outline-none ring-inset focus-visible:ring-2",
        isActive ? "bg-primary/5" : "hover:bg-accent/60",
      )}
    >
      <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-black">
        {feedback.screenshotUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Screenshots come from the deployment's own storage host, and image optimization is off in next.config.mjs
          <img
            src={feedback.screenshotUrl}
            alt=""
            className="size-full object-contain"
          />
        ) : null}
        {geometry ? <SelectionMarker geometry={geometry} /> : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="line-clamp-3 text-base leading-snug font-medium break-words whitespace-pre-wrap">
          {feedback.comment}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <FeedbackStatusName
              status={feedback.status}
              iconClassName="size-4"
            />
          </span>
          <TicketId ticketId={feedback.ticketId} />
          <span className="font-mono tabular-nums">
            {formatFeedbackTime(feedback.startMs ?? 0, feedback.endMs)}
          </span>
          <span className="max-w-full truncate">{feedback.reviewer.name}</span>
        </div>
      </div>
    </button>
  );
}
