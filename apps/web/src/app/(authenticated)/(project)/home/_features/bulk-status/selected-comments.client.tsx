"use client";

import { toast } from "sonner";
import type { ListFeedbackOutput } from "../../../inbox/_services/list-feedback";
import {
  type BulkStatus,
  formatCommentCount,
  getNothingToChangeMessage,
  planBulkStatusChange,
} from "../../_helpers/bulk-status-change";
import { BulkStatusBar } from "./bulk-status-bar.client";
import { useBulkStatusChange } from "./use-bulk-status-change";

type SelectedCommentsProps = {
  projectId: string;
  selected: ListFeedbackOutput;
  onClear: () => void;
  /** Takes the keyboard's place when the bar it was in goes away. */
  returnFocusRef: React.RefObject<HTMLElement | null>;
};

/** What can be done with the selected comments. Renders nothing without one. */
export function SelectedComments({
  projectId,
  selected,
  onClear,
  returnFocusRef,
}: SelectedCommentsProps) {
  const { changeStatus, isPending } = useBulkStatusChange({
    projectId,
    onChanged: handleClear,
  });

  function handleClear() {
    onClear();
    returnFocusRef.current?.focus({ preventScroll: true });
  }

  function handleApply(status: BulkStatus) {
    const change = planBulkStatusChange(selected, status);
    if (change.feedbackIds.length === 0) {
      toast.info(getNothingToChangeMessage(change));
      return;
    }
    changeStatus(change);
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
          isPending={isPending}
          onApply={handleApply}
          onClear={handleClear}
        />
      )}
    </>
  );
}
