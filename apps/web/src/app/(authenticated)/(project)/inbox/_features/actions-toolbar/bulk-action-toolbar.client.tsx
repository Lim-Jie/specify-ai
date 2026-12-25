"use client";

import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Separator } from "@workspace/ui/components/separator";
import { Archive, ArrowRight, X } from "lucide-react";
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
    <div className="flex animate-in flex-wrap items-center gap-2 rounded-lg border bg-muted/50 p-2 duration-200 fade-in">
      <Badge variant="secondary">
        <span className="tabular-nums">{selectedItems.length}</span> selected
      </Badge>

      <CopySelectedMarkdown items={selectedItems} />

      <Separator
        orientation="vertical"
        className="ml-2 data-[orientation=vertical]:h-5"
      />

      <div className="flex flex-wrap items-center gap-1">
        <span className="ml-2 text-xs text-muted-foreground">Move to:</span>
        {VisibleFeedbackStatusEnum.options.map((status) => (
          <Button
            key={status}
            variant="outline"
            size="sm"
            onClick={() => onMoveToStatus(status)}
            className="h-7 text-xs"
          >
            <ArrowRight className="mr-1 size-3" />
            {getFeedbackStatusLabel(status)}
          </Button>
        ))}
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={onArchive}
        className="h-7 text-xs"
      >
        <Archive className="mr-1 size-3" />
        Archive
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearSelection}
        className="ml-auto h-7 text-xs"
      >
        <X className="mr-1 size-3" />
        Clear
      </Button>
    </div>
  );
}
