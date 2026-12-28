"use client";

import { getFeedbackPhaseAppearance } from "@/app/_domains/feedback/_components/feedback-phase-appearance";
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
  /** What the badges count. */
  feedback: { status: string }[];
  /** Null for every status. */
  value: CommentFilter | null;
  onChange: (filter: CommentFilter | null) => void;
};

/**
 * A badge per phase. The Statuses inside a phase hang below its badge, once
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
      className="flex flex-wrap items-start gap-2"
    >
      <FilterBadge
        pressed={value === null}
        pressedClassName="border-foreground/30 bg-accent text-foreground"
        onClick={() => onChange(null)}
      >
        All
      </FilterBadge>
      {countByPhase(feedback).map(({ phase, count }) => {
        const pressed = getPhasePressedState(value, phase);
        return (
          <div key={phase} className="flex flex-col gap-1">
            <FilterBadge
              pressed={pressed}
              pressedClassName={getFeedbackPhaseAppearance(phase).pillClassName}
              onClick={() => onChange(pressed === true ? null : phase)}
            >
              <FeedbackPhaseName phase={phase} />
              <span className="tabular-nums">{count}</span>
            </FilterBadge>
            {openGroup?.phase === phase && (
              <div
                role="group"
                aria-label={`Filter ${getFeedbackPhaseLabel(phase)} by status`}
                // Wider than its badge, without moving the badges beside it.
                className="flex flex-col items-start gap-1 pl-2 contain-inline-size"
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
        "inline-flex items-center gap-1.5 rounded-sm py-1 pr-1 text-xs whitespace-nowrap transition-colors",
        pressed
          ? "font-semibold text-foreground"
          : "font-medium text-muted-foreground hover:text-foreground",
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

type FilterBadgeProps = {
  pressed: boolean | "mixed";
  pressedClassName: string;
  onClick: () => void;
  children: React.ReactNode;
};

function FilterBadge({
  pressed,
  pressedClassName,
  onClick,
  children,
}: FilterBadgeProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        pressed
          ? pressedClassName
          : "bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground",
        // Part of the phase is shown, so its badge is only outlined.
        pressed === "mixed" && "bg-card",
      )}
    >
      {children}
    </button>
  );
}
