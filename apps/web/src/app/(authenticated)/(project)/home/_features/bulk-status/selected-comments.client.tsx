"use client";

import type { VisibleFeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { ListFeedbackOutput } from "../../../inbox/_services/list-feedback";
import {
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
  selectAll: React.ReactNode;
  onClear: () => void;
  /** Takes the keyboard's place when the bar it was in goes away. */
  returnFocusRef: React.RefObject<HTMLElement | null>;
};

type DialogStep = "closed" | "asking" | "sending";

/** What can be done with the selected comments. Shows nothing without one. */
export function SelectedComments({
  projectId,
  selected,
  selectAll,
  onClear,
  returnFocusRef,
}: SelectedCommentsProps) {
  const [change, setChange] = useState<BulkStatusChange | null>(null);
  const [step, setStep] = useState<DialogStep>("closed");
  const applyRef = useRef<HTMLButtonElement>(null);
  const changeStatus = useBulkStatusChange({
    projectId,
    onChanged: onClear,
    onSettled: () => setStep("closed"),
  });

  function handleClear() {
    onClear();
    returnFocusRef.current?.focus({ preventScroll: true });
  }

  function handleApply(status: VisibleFeedbackStatus) {
    const next = planBulkStatusChange(selected, status);
    if (next.feedbackIds.length === 0) {
      toast.info(getNothingToChangeMessage(next));
      return;
    }
    setChange(next);
    setStep("asking");
  }

  function handleConfirm(confirmed: BulkStatusChange) {
    // The button stays on screen while the dialog fades out, so the second
    // click of a double click can still land on it.
    if (step !== "asking") return;
    // Not the mutation's own pending state, which arrives after that click.
    setStep("sending");
    changeStatus(confirmed);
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
          selectAll={selectAll}
          applyRef={applyRef}
          onApply={handleApply}
          onClear={handleClear}
        />
      )}
      <BulkStatusDialog
        change={change}
        isOpen={step !== "closed"}
        isPending={step === "sending"}
        onConfirm={handleConfirm}
        onClose={() => setStep("closed")}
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
