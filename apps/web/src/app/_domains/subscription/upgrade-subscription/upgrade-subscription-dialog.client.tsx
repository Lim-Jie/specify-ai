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
import type { ReactNode } from "react";
import { useState } from "react";
import { PlanSelection } from "./plan-selection.client";

type UpgradeSubscriptionDialogProps = {
  trigger?: ReactNode;
};

export function UpgradeSubscriptionDialog({
  trigger,
}: UpgradeSubscriptionDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="outline">Change plan</Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Choose your plan</DialogTitle>
          <DialogDescription>
            Select the plan that best fits your needs.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <PlanSelection />}
      </DialogContent>
    </Dialog>
  );
}
