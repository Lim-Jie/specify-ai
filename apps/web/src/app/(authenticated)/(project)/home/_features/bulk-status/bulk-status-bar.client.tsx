"use client";

import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { ActionButton } from "@workspace/ui/components/action-button";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { cn } from "@workspace/ui/lib/utils";
import { useId, useState } from "react";
import {
  type BulkStatus,
  BulkStatusEnum,
} from "../../_helpers/bulk-status-change";

type BulkStatusBarProps = {
  selectedCount: number;
  isPending: boolean;
  onApply: (status: BulkStatus) => void;
  onClear: () => void;
};

/** Stays in view while the list scrolls under it. */
export function BulkStatusBar({
  selectedCount,
  isPending,
  onApply,
  onClear,
}: BulkStatusBarProps) {
  const [status, setStatus] = useState<BulkStatus | null>(null);
  const statusId = useId();

  return (
    <div
      role="group"
      aria-label="Selected comments"
      className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2 pl-3 shadow-sm"
    >
      <span className="text-sm font-medium tabular-nums">
        {selectedCount} selected
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground max-sm:ml-auto"
        disabled={isPending}
        onClick={onClear}
      >
        Clear
      </Button>
      <div className="flex min-w-0 flex-1 items-center gap-2 max-sm:basis-full">
        <Label
          htmlFor={statusId}
          className="font-normal text-muted-foreground max-sm:sr-only"
        >
          Set status to
        </Label>
        <Select
          value={status ?? ""}
          onValueChange={(value) => setStatus(BulkStatusEnum.parse(value))}
          disabled={isPending}
        >
          <SelectTrigger
            id={statusId}
            size="sm"
            className="w-48 min-w-0 max-sm:flex-1"
          >
            <SelectValue placeholder="Choose a status" />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            {BulkStatusEnum.options.map((option) => {
              const { icon: StatusIcon, iconClassName } =
                getFeedbackStatusAppearance(option);
              return (
                <SelectItem key={option} value={option}>
                  <StatusIcon className={cn("size-3.5", iconClassName)} />
                  {getFeedbackStatusLabel(option)}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        <ActionButton
          type="button"
          size="sm"
          className="ml-auto"
          disabled={!status}
          pending={isPending}
          onClick={() => {
            if (status) onApply(status);
          }}
        >
          Apply
        </ActionButton>
      </div>
    </div>
  );
}
