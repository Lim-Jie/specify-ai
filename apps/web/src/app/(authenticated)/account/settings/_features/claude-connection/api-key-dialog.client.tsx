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
  /** What the new key takes over from, or null with nothing connected. */
  replaces: { keyEnding: string } | "subscription" | null;
  trigger: ReactNode;
};

export function ApiKeyDialog({
  organizationId,
  organizationName,
  replaces,
  trigger,
}: ApiKeyDialogProps) {
  const [open, setOpen] = useState(false);
  const replacesKey = replaces !== null && replaces !== "subscription";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {replacesKey ? "Replace Claude API key" : "Add Claude API key"}
          </DialogTitle>
          <DialogDescription>
            {replacesKey && (
              <>
                It replaces the key ending in{" "}
                <span className="font-mono">{replaces.keyEnding}</span> for
                every project in {organizationName}.
              </>
            )}
            {replaces === "subscription" &&
              `It replaces your Claude subscription for every project in ${organizationName}.`}
            {replaces === null &&
              `Every project in ${organizationName} will use it.`}
          </DialogDescription>
        </DialogHeader>
        <ApiKeyForm
          // A reopened dialog starts empty.
          key={String(open)}
          organizationId={organizationId}
          replaces={replacesKey}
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
