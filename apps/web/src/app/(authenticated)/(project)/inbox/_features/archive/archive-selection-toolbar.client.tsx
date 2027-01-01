"use client";

import { Button } from "@workspace/ui/components/button";
import { ArchiveRestore } from "lucide-react";
import { DeleteFeedbackDialog } from "./delete-feedback-dialog.client";

type ArchiveSelectionToolbarProps = {
  selectedCount: number;
  pageItemCount: number;
  onRestore: () => void;
  onDelete: () => void;
  onClearSelection: () => void;
  disabled: boolean;
};

export function ArchiveSelectionToolbar({
  selectedCount,
  pageItemCount,
  onRestore,
  onDelete,
  onClearSelection,
  disabled,
}: ArchiveSelectionToolbarProps) {
  return (
    <div role="toolbar" className="flex flex-1 items-center gap-3">
      <span className="text-sm font-medium tabular-nums">
        {selectedCount} of {pageItemCount} selected
      </span>

      <Button
        variant="outline"
        size="sm"
        onClick={onRestore}
        disabled={disabled}
      >
        <ArchiveRestore />
        Restore {selectedCount > 1 ? `(${selectedCount})` : ""}
      </Button>

      <DeleteFeedbackDialog
        count={selectedCount}
        onConfirm={onDelete}
        disabled={disabled}
      />

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearSelection}
        disabled={disabled}
        className="ml-auto"
      >
        Clear
      </Button>
    </div>
  );
}
