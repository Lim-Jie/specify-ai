"use client";

import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { cn } from "@workspace/ui/lib/utils";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { readDropColumnId } from "../../_helpers/board-drop-target";
import type { BoardColumnId } from "../../_helpers/board-columns";
import { KanbanCard } from "./kanban-card.client";

type FeedbackItem = ListFeedbackOutput[number];

type KanbanColumnBodyProps = {
  id: BoardColumnId;
  items: FeedbackItem[];
  selectedIds: Set<string>;
  isSortable: boolean;
  onToggleSelect: (id: string) => void;
  onSelectFeedback: (id: string) => void;
};

export function KanbanColumnBody({
  id,
  items,
  selectedIds,
  isSortable,
  onToggleSelect,
  onSelectFeedback,
}: KanbanColumnBodyProps) {
  const { setNodeRef, over } = useDroppable({
    id,
    data: { columnId: id },
  });
  // Hovering one of the column's cards still targets the column.
  const isOver = readDropColumnId(over) === id;
  const itemIds = items.map((feedback) => feedback.id);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-1 flex-col gap-2 rounded-xl border border-dashed p-2 transition-colors",
        isOver
          ? "border-primary/50 bg-primary/5"
          : "border-transparent bg-muted/60",
      )}
    >
      <SortableContext
        id={id}
        items={itemIds}
        strategy={verticalListSortingStrategy}
      >
        {items.length === 0 ? (
          <div className="py-10 text-center text-base text-muted-foreground">
            No items
          </div>
        ) : (
          items.map((feedback) => (
            <KanbanCard
              key={feedback.id}
              feedback={feedback}
              isSelected={selectedIds.has(feedback.id)}
              isDraggable
              isSortable={isSortable}
              onToggleSelect={onToggleSelect}
              onSelect={onSelectFeedback}
            />
          ))
        )}
      </SortableContext>
    </div>
  );
}
