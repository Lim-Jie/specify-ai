import { cn } from "@workspace/ui/lib/utils";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import {
  getBoardSummary,
  WAITING_THRESHOLD_DAYS,
} from "../../_helpers/board-summary";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import {
  type BoardColumnId,
  getBoardColumnId,
} from "../../_helpers/board-columns";
import { getBoardColumnAppearance } from "./board-column-appearance";
import { ColumnSelectCheckbox } from "./column-select-checkbox.client";

type BoardSummaryStripProps = {
  columns: readonly { id: BoardColumnId; title: string }[];
  feedback: ListFeedbackOutput;
  selectedIds: Set<string>;
  onToggleSelectAll: (columnId: string, itemIds: string[]) => void;
};

export function BoardSummaryStrip({
  columns,
  feedback,
  selectedIds,
  onToggleSelectAll,
}: BoardSummaryStripProps) {
  const summary = getBoardSummary(feedback, new Date());

  return (
    <div className="flex flex-col gap-4">
      {/* Distribution bar: one segment per status, sized by its share. */}
      <div className="flex h-1 overflow-hidden rounded-full bg-muted">
        {summary.statusCounts.map(({ status, count }) => {
          if (!count) return null;
          return (
            <div
              key={status}
              className={cn(
                "h-full",
                getFeedbackStatusAppearance(status).swatchClassName,
              )}
              style={{ width: `${(count / summary.total) * 100}%` }}
            />
          );
        })}
      </div>

      {/* One heading over each column of the board. */}
      <div className="grid grid-cols-4 gap-4">
        {columns.map((col) => {
          const appearance = getBoardColumnAppearance(col.id);
          const StatusIcon = appearance.icon;
          const itemIds = feedback
            .filter((f) => getBoardColumnId(f.status) === col.id)
            .map((f) => f.id);

          return (
            // Its checkbox stands over the ones of the cards below.
            <div key={col.id} className="flex flex-col gap-1 px-6.25">
              <div className="flex items-center gap-2.5 text-base">
                <ColumnSelectCheckbox
                  columnTitle={col.title}
                  itemIds={itemIds}
                  selectedIds={selectedIds}
                  onToggle={() => onToggleSelectAll(col.id, itemIds)}
                />
                <StatusIcon
                  className={cn("size-4", appearance.iconClassName)}
                />
                <span className="font-medium">{col.title}</span>
                <span className="text-muted-foreground tabular-nums">
                  {itemIds.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-2.5 text-sm text-muted-foreground empty:hidden">
                {col.id === "new" && summary.unassignedNewCount > 0 && (
                  <span>{summary.unassignedNewCount} unassigned</span>
                )}
                {col.id === "new" &&
                  summary.oldestNewWaitingDays >= WAITING_THRESHOLD_DAYS && (
                    <span className="text-warning">
                      oldest {summary.oldestNewWaitingDays}d
                    </span>
                  )}
                {col.id === "resolved" && summary.total > 0 && (
                  <span>{summary.resolvedPercent}% of the board</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
