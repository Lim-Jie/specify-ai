"use client";

import { DecisionStatusEnum } from "@/app/_domains/feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";

type DecisionStatus = (typeof DecisionStatusEnum.options)[number];

type DecisionDialogProps = {
  open: boolean;
  onDecide: (status: DecisionStatus) => void;
  onCancel: () => void;
};

/** Asks which decision a card dropped in the Decision column gets. */
export function DecisionDialog({
  open,
  onDecide,
  onCancel,
}: DecisionDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Choose a decision</DialogTitle>
          <DialogDescription>
            The reviewer sees it as the status of their comment.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {DecisionStatusEnum.options.map((status) => {
            const { icon: Icon, iconClassName } =
              getFeedbackStatusAppearance(status);
            return (
              <Button
                key={status}
                variant="outline"
                className="justify-start"
                onClick={() => onDecide(status)}
              >
                <Icon className={iconClassName} />
                {getFeedbackStatusLabel(status)}
              </Button>
            );
          })}
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
