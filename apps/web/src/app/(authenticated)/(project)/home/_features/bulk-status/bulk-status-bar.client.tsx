"use client";

import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import {
  FeedbackPhaseName,
  FeedbackStatusName,
} from "@/app/_domains/feedback/_components/feedback-status-name";
import { PHASE_GROUPS } from "@/app/_domains/feedback/_helpers/feedback-phase";
import type { VisibleFeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { useId, useState } from "react";

type BulkStatusBarProps = {
  selectedCount: number;
  /** Beside the count. */
  selectAll: React.ReactNode;
  applyRef: React.Ref<HTMLButtonElement>;
  onApply: (status: VisibleFeedbackStatus) => void;
  onClear: () => void;
};

/** Stays in view while the list scrolls under it. */
export function BulkStatusBar({
  selectedCount,
  selectAll,
  applyRef,
  onApply,
  onClear,
}: BulkStatusBarProps) {
  const [status, setStatus] = useState<VisibleFeedbackStatus | null>(null);
  const statusId = useId();

  return (
    <div
      role="group"
      aria-label="Selected comments"
      className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2 pl-4 shadow-md"
    >
      <span className="text-sm font-medium tabular-nums">
        {selectedCount} selected
      </span>
      {selectAll}
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground max-sm:ml-auto"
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
          onValueChange={(value) =>
            setStatus(VisibleFeedbackStatusEnum.parse(value))
          }
        >
          <SelectTrigger
            id={statusId}
            size="sm"
            className="w-48 min-w-0 max-sm:flex-1"
          >
            <SelectValue placeholder="Choose a status" />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            {PHASE_GROUPS.map(({ phase, statuses, isDivided }) => {
              const items = statuses.map((option) => (
                <SelectItem
                  key={option}
                  value={option}
                  // Its icon stands under the name of its phase.
                  className={isDivided ? "pl-7.5" : undefined}
                >
                  <FeedbackStatusName status={option} />
                </SelectItem>
              ));
              if (!isDivided) return items;
              return (
                <SelectGroup key={phase}>
                  <SelectLabel className="flex items-center gap-2 text-sm">
                    <FeedbackPhaseName phase={phase} />
                  </SelectLabel>
                  {items}
                </SelectGroup>
              );
            })}
          </SelectContent>
        </Select>
        <Button
          ref={applyRef}
          size="sm"
          className="ml-auto"
          disabled={!status}
          onClick={() => {
            if (status) onApply(status);
          }}
        >
          Apply
        </Button>
      </div>
    </div>
  );
}
