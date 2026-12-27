"use client";

import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { Terminal } from "lucide-react";
import { FeedbackDiagnostics } from "./feedback-diagnostics.client";

type ViewDiagnosticsDialogProps = {
  projectId: string;
  feedbackId: string;
};

export function ViewDiagnosticsDialog({
  projectId,
  feedbackId,
}: ViewDiagnosticsDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Terminal className="size-3.5" />
          View diagnostics
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Diagnostics</DialogTitle>
          <DialogDescription>
            Console and network activity captured before this feedback was
            submitted.
          </DialogDescription>
        </DialogHeader>
        <FeedbackDiagnostics projectId={projectId} feedbackId={feedbackId} />
      </DialogContent>
    </Dialog>
  );
}
