"use client";

import {
  FeedbackPhaseName,
  FeedbackStatusName,
} from "@/app/_domains/feedback/_components/feedback-status-name";
import { countByStatus } from "@/app/_domains/feedback/_helpers/count-by-status";
import {
  countByPhase,
  getFeedbackPhaseLabel,
  PHASE_GROUPS,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import type { FeedbackStatus } from "@/app/_domains/feedback/_types/feedback-status";
import { cn } from "@workspace/ui/lib/utils";
import { CornerDownRight } from "lucide-react";
import {
  type CommentFilter,
  getPhasePressedState,
} from "../_helpers/comment-filter";

type FeedbackStatusFilterProps = {
  /** What the buttons count. */
  feedback: { status: string }[];
  /** Null for every status. */
  value: CommentFilter | null;
  onChange: (filter: CommentFilter | null) => void;
};

/**
 * A button per phase. The Statuses inside a phase hang below its button, once
 * the phase or one of them is in use.
 */
export function FeedbackStatusFilter({
  feedback,
  value,
  onChange,
}: FeedbackStatusFilterProps) {
  const openGroup = PHASE_GROUPS.find(
    ({ phase, isDivided }) =>
      isDivided && getPhasePressedState(value, phase) !== false,
  );

  return (
    <div
      role="group"
      aria-label="Filter by phase"
      className="flex flex-wrap items-start gap-1"
    >
      <FilterButton pressed={value === null} onClick={() => onChange(null)}>
        All
      </FilterButton>
      {countByPhase(feedback).map(({ phase, count }) => {
        const pressed = getPhasePressedState(value, phase);
        return (
          <div key={phase} className="flex flex-col gap-1">
            <FilterButton
              pressed={pressed}
              onClick={() => onChange(pressed === true ? null : phase)}
            >
              <FeedbackPhaseName phase={phase} />
              <span className="text-muted-foreground tabular-nums">
                {count}
              </span>
            </FilterButton>
            {openGroup?.phase === phase && (
              <div
                role="group"
                aria-label={`Filter ${getFeedbackPhaseLabel(phase)} by status`}
                // Wider than its button, without moving the buttons beside it.
                className="flex flex-col items-start gap-0.5 pl-3 contain-inline-size"
              >
                {countByStatus(feedback, openGroup.statuses).map(
                  ({ status, count: statusCount }) => (
                    <StatusItem
                      key={status}
                      status={status}
                      count={statusCount}
                      pressed={value === status}
                      // Without it, the phase around it is what is left.
                      onClick={() =>
                        onChange(value === status ? phase : status)
                      }
                    />
                  ),
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

type StatusItemProps = {
  status: FeedbackStatus;
  count: number;
  pressed: boolean;
  onClick: () => void;
};

function StatusItem({ status, count, pressed, onClick }: StatusItemProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm py-1 pr-1 text-sm whitespace-nowrap transition-colors",
        pressed
          ? "font-medium text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <CornerDownRight
        className="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden
      />
      <FeedbackStatusName status={status} />
      <span className="tabular-nums">{count}</span>
    </button>
  );
}

type FilterButtonProps = {
  pressed: boolean | "mixed";
  onClick: () => void;
  children: React.ReactNode;
};

function FilterButton({ pressed, onClick, children }: FilterButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-8.5 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors",
        // With "mixed", part of the phase is shown, so it has no fill.
        pressed === true && "bg-accent",
        pressed === false && "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
