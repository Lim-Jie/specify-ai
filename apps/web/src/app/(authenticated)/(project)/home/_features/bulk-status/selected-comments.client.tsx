"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import type { ListFeedbackOutput } from "../../../inbox/_services/list-feedback";
import {
  type BulkStatus,
  type BulkStatusChange,
  formatCommentCount,
  getNothingToChangeMessage,
  planBulkStatusChange,
} from "../../_helpers/bulk-status-change";
import { BulkStatusBar } from "./bulk-status-bar.client";
import { BulkStatusDialog } from "./bulk-status-dialog.client";
import { useBulkStatusChange } from "./use-bulk-status-change";

type SelectedCommentsProps = {
  projectId: string;
  selected: ListFeedbackOutput;
  onClear: () => void;
  /** Takes the keyboard's place when the bar it was in goes away. */
  returnFocusRef: React.RefObject<HTMLElement | null>;
};

/** What can be done with the selected comments. Shows nothing without one. */
export function SelectedComments({
  projectId,
  selected,
  onClear,
  returnFocusRef,
}: SelectedCommentsProps) {
  const [change, setChange] = useState<BulkStatusChange | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const applyRef = useRef<HTMLButtonElement>(null);
  const { changeStatus, isPending } = useBulkStatusChange({
    projectId,
    onChanged: onClear,
    onSettled: () => setIsConfirming(false),
  });

  function handleClear() {
    onClear();
    returnFocusRef.current?.focus({ preventScroll: true });
  }

  function handleApply(status: BulkStatus) {
    const next = planBulkStatusChange(selected, status);
    if (next.feedbackIds.length === 0) {
      toast.info(getNothingToChangeMessage(next));
      return;
    }
    setChange(next);
    setIsConfirming(true);
  }

  return (
    <>
      {/* Always there: a live region only announces what changes inside it. */}
      <p role="status" className="sr-only">
        {selected.length > 0 &&
          `${formatCommentCount(selected.length)} selected.`}
      </p>
      {selected.length > 0 && (
        <BulkStatusBar
          selectedCount={selected.length}
          applyRef={applyRef}
          onApply={handleApply}
          onClear={handleClear}
        />
      )}
      <BulkStatusDialog
        change={change}
        isOpen={isConfirming}
        isPending={isPending}
        onConfirm={changeStatus}
        onClose={() => setIsConfirming(false)}
        // The bar is gone after a change, and still there after a Cancel.
        onReturnFocus={() =>
          (applyRef.current ?? returnFocusRef.current)?.focus({
            preventScroll: true,
          })
        }
      />
    </>
  );
}
