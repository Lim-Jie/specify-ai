"use client";

import { useFeedbackMutations } from "@/app/(authenticated)/(project)/inbox/_features/feedback-mutations/use-feedback-mutations";
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import * as React from "react";
import {
  type BoardSort,
  resolveDropNeighbours,
  sortColumnFeedback,
} from "../../_helpers/board-column-order";
import {
  type BoardSource,
  matchesBoardSource,
} from "../../_helpers/board-source";
import {
  type BoardRequestType,
  matchesBoardRequestType,
} from "../../_helpers/board-request-type";
import type { FeedbackStatus } from "@/app/_domains/feedback";
import {
  BOARD_COLUMNS,
  type BoardColumnId,
  type BoardStatus,
  getBoardColumnId,
  getDropStatus,
} from "../../_helpers/board-columns";
import { matchesFeedbackSearch } from "@/app/_domains/feedback/_helpers/matches-feedback-search";
import { BulkActionToolbar } from "../actions-toolbar/bulk-action-toolbar.client";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import {
  detectDropTarget,
  readDropColumnId,
} from "../../_helpers/board-drop-target";
import { BoardSummaryStrip } from "./board-summary-strip";
import { DecisionDialog } from "./decision-dialog.client";
import { KanbanCardOverlay } from "./kanban-card.client";
import { KanbanColumnBody } from "./kanban-column.client";
import { KanbanMobile } from "./kanban-mobile.client";

type FeedbackItem = ListFeedbackOutput[number];

type KanbanBoardProps = {
  feedback: FeedbackItem[];
  source: BoardSource;
  requestType: BoardRequestType | null;
  /** Null shows the Feedback of everyone. */
  reviewerId: string | null;
  /** What the search box holds: a ticket ID or words of the comment. */
  search: string;
  sort: BoardSort;
  onSelectFeedback: (id: string) => void;
};

type CardDrop = {
  feedbackId: string;
  /** Null under a date sort, which orders the column itself. */
  neighbours: ReturnType<typeof resolveDropNeighbours> | null;
};

// A drop on the column itself rather than on a card lands at the bottom. Within
// a column the sortable already reports the slot. The target column of a
// cross-column drop opens no gap, so the card goes above or below the hovered
// card depending on which half it was dropped on.
function resolveDropIndex(
  { active, over }: DragEndEvent,
  overIndex: number,
  columnLength: number,
  isSameColumn: boolean,
) {
  if (overIndex === -1 || !over) return columnLength;
  if (isSameColumn) return overIndex;
  const dragged = active.rect.current.translated;
  if (!dragged) return overIndex;
  const isBelow =
    dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2;
  return isBelow ? overIndex + 1 : overIndex;
}

export function KanbanBoard({
  feedback,
  source,
  requestType,
  reviewerId,
  search,
  sort,
  onSelectFeedback,
}: KanbanBoardProps) {
  const { updateStatus, bulkUpdateStatus, moveFeedback } =
    useFeedbackMutations();
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [undecidedDrop, setUndecidedDrop] = React.useState<CardDrop | null>(
    null,
  );

  const sensors = useSensors(
    // The whole card is the drag source, so a click must still open it: the
    // mouse drags only after moving, touch only after a long press (so the
    // board still scrolls).
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const filtered = React.useMemo(
    () =>
      feedback.filter(
        (f) =>
          getBoardColumnId(f.status) !== null &&
          matchesBoardSource(f, source) &&
          matchesBoardRequestType(f, requestType) &&
          (reviewerId === null || f.reviewer.id === reviewerId) &&
          matchesFeedbackSearch(f, search),
      ),
    [feedback, source, requestType, reviewerId, search],
  );

  const grouped = React.useMemo(() => {
    const getItems = (columnId: BoardColumnId) =>
      sortColumnFeedback(
        filtered.filter((f) => getBoardColumnId(f.status) === columnId),
        sort,
      );
    return {
      new: getItems("new"),
      decision: getItems("decision"),
      in_progress: getItems("in_progress"),
      resolved: getItems("resolved"),
    } satisfies Record<BoardColumnId, FeedbackItem[]>;
  }, [filtered, sort]);

  function placeCard(
    { feedbackId, neighbours }: CardDrop,
    status: BoardStatus,
  ) {
    if (neighbours) {
      moveFeedback(feedbackId, status, neighbours.beforeId, neighbours.afterId);
    } else {
      updateStatus(feedbackId, status);
    }
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    const feedbackId = active.id as string;
    const columnId = readDropColumnId(over);

    const item = feedback.find((f) => f.id === feedbackId);
    if (!item || !over || !columnId) return;

    const isSameColumn = getBoardColumnId(item.status) === columnId;
    const newStatus = getDropStatus(item.status, columnId);

    // The card stays where it was until the User says which decision it is.
    const dropCard = (drop: CardDrop) =>
      newStatus ? placeCard(drop, newStatus) : setUndecidedDrop(drop);

    // A date sort orders the column itself, so a drop there only ever changes
    // the Status and a same-column drop does nothing.
    if (sort !== "manual") {
      if (!isSameColumn) dropCard({ feedbackId, neighbours: null });
      return;
    }
    if (over.id === feedbackId) return;

    // Under a filter these are the visible cards, so the card lands
    // between its visible neighbours.
    const columnIds = grouped[columnId].map((f) => f.id);
    const overIndex = columnIds.indexOf(over.id as string);
    const target = resolveDropNeighbours(
      columnIds,
      feedbackId,
      resolveDropIndex(event, overIndex, columnIds.length, isSameColumn),
    );

    if (isSameColumn) {
      const current = resolveDropNeighbours(
        columnIds,
        feedbackId,
        columnIds.indexOf(feedbackId),
      );
      if (
        target.beforeId === current.beforeId &&
        target.afterId === current.afterId
      ) {
        return;
      }
    }

    dropCard({ feedbackId, neighbours: target });
  }

  function handleDragCancel() {
    setActiveId(null);
  }

  const activeFeedback = activeId
    ? (feedback.find((f) => f.id === activeId) ?? null)
    : null;

  function handleToggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleToggleSelectAll(_columnId: string, itemIds: string[]) {
    setSelectedIds((prev) => {
      const allSelected = itemIds.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        for (const id of itemIds) next.delete(id);
      } else {
        for (const id of itemIds) next.add(id);
      }
      return next;
    });
  }

  // A card that a filter hides, or that left the board meanwhile, is out of
  // sight, so no bulk action may reach it.
  const selectedItems = filtered.filter((f) => selectedIds.has(f.id));

  function handleBulkAction(status: FeedbackStatus) {
    const ids = selectedItems.map((f) => f.id);
    if (ids.length === 0) return;
    bulkUpdateStatus(ids, status);
    setSelectedIds(new Set());
  }

  const bulkToolbar = (
    <BulkActionToolbar
      selectedItems={selectedItems}
      onMoveToStatus={(status) => handleBulkAction(status)}
      onArchive={() => handleBulkAction("closed")}
      onClearSelection={() => setSelectedIds(new Set())}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="hidden lg:block">
        <BoardSummaryStrip
          columns={BOARD_COLUMNS}
          feedback={filtered}
          selectedIds={selectedIds}
          onToggleSelectAll={handleToggleSelectAll}
        />
      </div>

      <KanbanMobile
        columns={BOARD_COLUMNS}
        grouped={grouped}
        selectedIds={selectedIds}
        toolbar={bulkToolbar}
        onToggleSelect={handleToggleSelect}
        onToggleSelectAll={handleToggleSelectAll}
        onSelectFeedback={onSelectFeedback}
      />

      <div className="hidden lg:block">{bulkToolbar}</div>

      {/* Desktop: columns with DnD */}
      <DndContext
        sensors={sensors}
        collisionDetection={detectDropTarget}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="hidden gap-4 lg:grid lg:grid-cols-4">
          {BOARD_COLUMNS.map((col) => (
            <KanbanColumnBody
              key={col.id}
              id={col.id}
              items={grouped[col.id]}
              selectedIds={selectedIds}
              isSortable={sort === "manual"}
              onToggleSelect={handleToggleSelect}
              onSelectFeedback={onSelectFeedback}
            />
          ))}
        </div>
        {/* dropAnimation=null avoids the overlay sliding back to the source
            slot when the item has actually moved to another column. */}
        <DragOverlay dropAnimation={null}>
          {activeFeedback ? (
            <KanbanCardOverlay
              feedback={activeFeedback}
              isSelected={selectedIds.has(activeFeedback.id)}
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      <DecisionDialog
        open={undecidedDrop !== null}
        onDecide={(status) => {
          if (undecidedDrop) placeCard(undecidedDrop, status);
          setUndecidedDrop(null);
        }}
        onCancel={() => setUndecidedDrop(null)}
      />
    </div>
  );
}
