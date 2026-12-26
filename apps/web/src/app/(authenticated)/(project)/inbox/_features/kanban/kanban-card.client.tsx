"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { RequestTypeChip } from "@/app/_domains/feedback/_components/request-type-chip";
import { SuggestedChip } from "@/app/_domains/feedback/_components/suggested-chip";
import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { useSortable } from "@dnd-kit/sortable";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { cn } from "@workspace/ui/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { DecisionStatusEnum } from "@/app/_domains/feedback";
import { getBoardColumnId } from "../../_helpers/board-columns";
import { getWaitingDays, isWaitingTooLong } from "../../_helpers/board-summary";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { FeedbackStatusPill } from "@/app/_domains/feedback/_components/feedback-status-pill";
import { FeedbackTitleText } from "../../_components/feedback-title-text";
import { NarratedRecordingChip } from "../../_components/narrated-recording-chip";
import { AssigneeAvatar, TrackerChips, WaitingChip } from "./kanban-card-parts";
import { KanbanCardImage } from "./kanban-card-image";

type FeedbackItem = ListFeedbackOutput[number];

type KanbanCardProps = {
  feedback: FeedbackItem;
  isSelected: boolean;
  isDraggable: boolean;
  // Lets the other cards make room while dragging, which only the Manual sort
  // persists.
  isSortable: boolean;
  onToggleSelect: (id: string) => void;
  onSelect: (id: string) => void;
};

type KanbanCardViewProps = {
  feedback: FeedbackItem;
  isSelected: boolean;
  isDraggable?: boolean;
  isOverlay?: boolean;
  isDragging?: boolean;
  onToggleSelect?: (id: string) => void;
  onSelect?: (id: string) => void;
};

// Pure presentational card. Used as draggable source and inside DragOverlay.
function KanbanCardView({
  feedback,
  isSelected,
  isDraggable,
  isOverlay,
  isDragging,
  onToggleSelect,
  onSelect,
}: KanbanCardViewProps) {
  const appearance = getFeedbackStatusAppearance(feedback.status);
  const StatusIcon = appearance.icon;
  const now = new Date();
  const isWaiting = isWaitingTooLong(feedback, now);
  const hasTracker = [
    feedback.issueLink,
    feedback.linearIssueLink,
    feedback.jiraIssueLink,
    feedback.trelloIssueLink,
  ].some(Boolean);
  const narratedDurationMs =
    feedback.recording?.form === "narrated"
      ? feedback.recording.durationMs
      : null;
  // The other columns hold a single Status, which their title names.
  const isDecided = DecisionStatusEnum.safeParse(feedback.status).success;
  const hasChips =
    isDecided ||
    isWaiting ||
    hasTracker ||
    narratedDurationMs !== null ||
    feedback.requestType !== null ||
    feedback.suggestedChanges !== null;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 overflow-hidden rounded-lg border border-border bg-card py-3 transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm",
        // The open hand says the card moves; the hover lift says it opens.
        isDraggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        isOverlay && "cursor-grabbing shadow-lg",
        // Source stays in flow but invisible; DragOverlay shows the moving copy.
        isDragging && "invisible",
        isSelected && "border-primary/40 bg-primary/5 hover:border-primary/60",
      )}
      onClick={() => {
        if (isOverlay) return;
        onSelect?.(feedback.id);
      }}
    >
      <div className="flex gap-2 px-3">
        <div
          className="flex items-start pt-0.5"
          onClick={(e) => e.stopPropagation()}
          // Keeps a press on the checkbox from starting a drag of the card.
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onToggleSelect?.(feedback.id)}
            aria-label="Select feedback"
          />
        </div>

        <StatusIcon
          className={cn("mt-0.5 size-4 shrink-0", appearance.iconClassName)}
        />

        <FeedbackTitleText
          className="line-clamp-3 min-w-0 flex-1 text-sm leading-snug font-medium"
          titleOnly
          text={feedback.comment}
          source={feedback.titleSource}
        />
      </div>

      <KanbanCardImage feedback={feedback} />

      <div className="flex flex-col gap-2.5 px-3">
        {hasChips && (
          <div className="flex flex-wrap items-center gap-1.5">
            {isDecided && (
              <FeedbackStatusPill
                status={feedback.status}
                className="text-xs"
              />
            )}
            {feedback.suggestedChanges && <SuggestedChip />}
            {feedback.requestType && (
              <RequestTypeChip requestType={feedback.requestType} />
            )}
            {narratedDurationMs !== null && (
              <NarratedRecordingChip durationMs={narratedDurationMs} />
            )}
            {isWaiting && (
              <WaitingChip days={getWaitingDays(feedback.createdAt, now)} />
            )}
            <TrackerChips feedback={feedback} />
          </div>
        )}

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <TicketId ticketId={feedback.ticketId} />
          <span aria-hidden>·</span>
          <ReviewerAvatar reviewer={feedback.reviewer} size={20} />
          <span className="min-w-0 truncate">{feedback.reviewer.name}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">
            {formatDistanceToNow(feedback.createdAt, { addSuffix: true })}
          </span>
          {feedback.assignee && (
            <div className="ml-auto shrink-0">
              <AssigneeAvatar assignee={feedback.assignee} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function KanbanCard({
  feedback,
  isSelected,
  isDraggable,
  isSortable,
  onToggleSelect,
  onSelect,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    isDragging,
    transform,
    transition,
  } = useSortable({
    id: feedback.id,
    data: { columnId: getBoardColumnId(feedback.status) },
    disabled: !isDraggable,
  });

  const style =
    isSortable && transform
      ? {
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
          transition,
        }
      : undefined;

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <KanbanCardView
        feedback={feedback}
        isSelected={isSelected}
        isDraggable={isDraggable}
        isDragging={isDragging}
        onToggleSelect={onToggleSelect}
        onSelect={onSelect}
      />
    </div>
  );
}

type KanbanCardOverlayProps = {
  feedback: FeedbackItem;
  isSelected: boolean;
};

export function KanbanCardOverlay({
  feedback,
  isSelected,
}: KanbanCardOverlayProps) {
  return (
    <KanbanCardView feedback={feedback} isSelected={isSelected} isOverlay />
  );
}
