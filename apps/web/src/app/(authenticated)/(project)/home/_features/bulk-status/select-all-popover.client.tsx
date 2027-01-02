"use client";

import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import {
  FeedbackPhaseName,
  FeedbackStatusName,
} from "@/app/_domains/feedback/_components/feedback-status-name";
import { countByStatus } from "@/app/_domains/feedback/_helpers/count-by-status";
import {
  getFeedbackPhaseLabel,
  PHASE_GROUPS,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import type { VisibleFeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { cn } from "@workspace/ui/lib/utils";
import { useId, useState } from "react";
import { getColumnSelectionState } from "../../../inbox/_helpers/column-selection-state";
import { formatCommentCount } from "../../_helpers/bulk-status-change";
import { toggleStatuses } from "../../_helpers/toggle-statuses";

type SelectAllPopoverProps = {
  /** The comments that match the filter and the search. */
  matching: { status: string }[];
  onSelect: (statuses: VisibleFeedbackStatus[]) => void;
};

/** Asks which comments to select, by their status, before it selects any. */
export function SelectAllPopover({
  matching,
  onSelect,
}: SelectAllPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useId();

  return (
    // Modal, so the click that closes it does not also press what is under it.
    <Popover modal open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          Select all
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        aria-labelledby={titleId}
        className="flex flex-col gap-2 p-2.5"
      >
        <h3 id={titleId} className="px-2 pt-1 text-base font-semibold">
          Select comments by phase
        </h3>
        {/* Gone while it is closed, so it opens with every row ticked. */}
        <StatusChoice
          matching={matching}
          onConfirm={(statuses) => {
            onSelect(statuses);
            setIsOpen(false);
          }}
          onCancel={() => setIsOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

type StatusChoiceProps = {
  matching: { status: string }[];
  onConfirm: (statuses: VisibleFeedbackStatus[]) => void;
  onCancel: () => void;
};

function StatusChoice({ matching, onConfirm, onCancel }: StatusChoiceProps) {
  const [unticked, setUnticked] = useState<Set<VisibleFeedbackStatus>>(
    new Set(),
  );
  const counts = countByStatus(
    matching,
    VisibleFeedbackStatusEnum.options,
  ).filter(({ count }) => count > 0);
  const ticked = counts.filter(({ status }) => !unticked.has(status));
  const tickedStatuses = ticked.map(({ status }) => status);
  const tickedCount = sumCounts(ticked);

  /** What a row needs to know about the Statuses it stands for. */
  function getRow(statuses: VisibleFeedbackStatus[]) {
    // Those without a comment cannot be ticked, so they do not count.
    const present = counts.filter(({ status }) => statuses.includes(status));
    const presentStatuses = present.map(({ status }) => status);
    return {
      count: sumCounts(present),
      checked: getColumnSelectionState(
        presentStatuses,
        new Set(tickedStatuses),
      ),
      onToggle: () =>
        setUnticked((current) => toggleStatuses(current, presentStatuses)),
    };
  }

  return (
    <>
      <div className="flex flex-col">
        {PHASE_GROUPS.map(({ phase, statuses, isDivided }) => (
          <div key={phase} className="contents">
            <ChoiceRow {...getRow(statuses)}>
              <FeedbackPhaseName phase={phase} />
            </ChoiceRow>
            {isDivided && (
              <div
                role="group"
                aria-label={getFeedbackPhaseLabel(phase)}
                className="flex flex-col pl-6"
              >
                {statuses.map((status) => (
                  <ChoiceRow key={status} {...getRow([status])}>
                    <FeedbackStatusName status={status} />
                  </ChoiceRow>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2 border-t pt-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          size="sm"
          className="tabular-nums"
          disabled={tickedCount === 0}
          onClick={() => onConfirm(tickedStatuses)}
        >
          Select {formatCommentCount(tickedCount)}
        </Button>
      </div>
    </>
  );
}

type ChoiceRowProps = {
  count: number;
  checked: boolean | "indeterminate";
  onToggle: () => void;
  children: React.ReactNode;
};

function ChoiceRow({ count, checked, onToggle, children }: ChoiceRowProps) {
  const isEmpty = count === 0;
  return (
    <label
      className={cn(
        "flex items-center gap-2 rounded-sm px-2 py-1.5 text-base",
        isEmpty ? "opacity-50" : "cursor-pointer hover:bg-accent",
      )}
    >
      <Checkbox
        checked={checked}
        disabled={isEmpty}
        onCheckedChange={onToggle}
        className="mr-1 disabled:opacity-100"
      />
      {children}
      <span className="ml-auto text-muted-foreground tabular-nums">
        {count}
      </span>
    </label>
  );
}

function sumCounts(counts: { count: number }[]) {
  return counts.reduce((sum, { count }) => sum + count, 0);
}
