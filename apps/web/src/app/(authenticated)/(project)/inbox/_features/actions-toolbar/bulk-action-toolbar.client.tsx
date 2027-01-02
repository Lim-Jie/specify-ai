"use client";

import { Button } from "@workspace/ui/components/button";
import { Separator } from "@workspace/ui/components/separator";
import {
  type FeedbackStatus,
  VisibleFeedbackStatusEnum,
} from "@/app/_domains/feedback";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { CopySelectedMarkdown } from "./copy-selected-markdown.client";

type BulkActionToolbarProps = {
  selectedItems: ListFeedbackOutput[number][];
  onMoveToStatus: (status: FeedbackStatus) => void;
  onArchive: () => void;
  onClearSelection: () => void;
};

export function BulkActionToolbar({
  selectedItems,
  onMoveToStatus,
  onArchive,
  onClearSelection,
}: BulkActionToolbarProps) {
  if (selectedItems.length === 0) return null;

  return (
    <div className="flex animate-in flex-wrap items-center gap-2 rounded-xl border bg-card py-2.5 pr-2.5 pl-4 duration-150 fade-in">
      <span className="mr-2 text-base font-medium">
        <span className="tabular-nums">{selectedItems.length}</span> selected
      </span>

      <CopySelectedMarkdown items={selectedItems} />

      <Separator
        orientation="vertical"
        className="ml-1 data-[orientation=vertical]:h-5"
      />

      <div className="flex flex-wrap items-center gap-1">
        <span className="mx-2 text-sm text-muted-foreground">Move to:</span>
        {VisibleFeedbackStatusEnum.options.map((status) => (
          <Button
            key={status}
            variant="outline"
            size="sm"
            onClick={() => onMoveToStatus(status)}
          >
            {getFeedbackStatusLabel(status)}
          </Button>
        ))}
      </div>

      <Button variant="outline" size="sm" onClick={onArchive}>
        Archive
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearSelection}
        className="ml-auto"
      >
        Clear
      </Button>
    </div>
  );
}
