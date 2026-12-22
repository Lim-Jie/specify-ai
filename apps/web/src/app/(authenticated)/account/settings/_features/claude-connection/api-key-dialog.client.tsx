"use client";

import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { type ReactNode, useState } from "react";
import { ApiKeyForm } from "./api-key-form.client";

type ApiKeyDialogProps = {
  organizationId: string;
  organizationName: string;
  /** The last four of the key it replaces, or null over a Claude subscription. */
  replacesKeyEnding: string | null;
  trigger: ReactNode;
};

export function ApiKeyDialog({
  organizationId,
  organizationName,
  replacesKeyEnding,
  trigger,
}: ApiKeyDialogProps) {
  const [open, setOpen] = useState(false);
  const replaces = replacesKeyEnding !== null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {replaces ? "Replace Claude API key" : "Add Claude API key"}
          </DialogTitle>
          <DialogDescription>
            {replaces ? (
              <>
                It replaces the key ending in{" "}
                <span className="font-mono">{replacesKeyEnding}</span> for every
                project in {organizationName}.
              </>
            ) : (
              `It replaces your Claude subscription for every project in ${organizationName}.`
            )}
          </DialogDescription>
        </DialogHeader>
        <ApiKeyForm
          // A reopened dialog starts empty.
          key={String(open)}
          organizationId={organizationId}
          replaces={replaces}
          cancel={
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
          }
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
