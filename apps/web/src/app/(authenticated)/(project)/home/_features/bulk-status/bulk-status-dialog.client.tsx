"use client";

import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { ActionButton } from "@workspace/ui/components/action-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import {
  type BulkStatusChange,
  formatCommentCount,
  getUnchangedNote,
} from "../../_helpers/bulk-status-change";

type BulkStatusDialogProps = {
  /** Stays the same while the dialog closes, so its text does too. */
  change: BulkStatusChange | null;
  isOpen: boolean;
  isPending: boolean;
  onConfirm: (change: BulkStatusChange) => void;
  onClose: () => void;
  onReturnFocus: () => void;
};

/** Asks before a Status is set on the selected comments. */
export function BulkStatusDialog({
  change,
  isOpen,
  isPending,
  onConfirm,
  onClose,
  onReturnFocus,
}: BulkStatusDialogProps) {
  if (!change) return null;

  const count = formatCommentCount(change.feedbackIds.length);

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => {
        // A request on its way cannot be called back.
        if (!open && !isPending) onClose();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            Change {count} to {getFeedbackStatusLabel(change.status)}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {getUnchangedNote(change)} Reviewers who turned on status emails are
            notified.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <ActionButton
            type="button"
            pending={isPending}
            onClick={() => onConfirm(change)}
          >
            Confirm
          </ActionButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
