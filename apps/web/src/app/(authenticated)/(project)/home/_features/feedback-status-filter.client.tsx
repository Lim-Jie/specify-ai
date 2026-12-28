"use client";

import { getFeedbackPhaseAppearance } from "@/app/_domains/feedback/_components/feedback-phase-appearance";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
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
  /** Before the badges, in the same row. */
  children?: React.ReactNode;
};

/**
 * A badge per phase. The Statuses inside a phase have theirs on a line of
 * their own, once the phase or one of them is in use.
 */
export function FeedbackStatusFilter({
  feedback,
  value,
  onChange,
  children,
}: FeedbackStatusFilterProps) {
  const openGroup = PHASE_GROUPS.find(
    ({ phase, isDivided }) =>
      isDivided && getPhasePressedState(value, phase) !== false,
  );

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label="Filter by phase"
        className="flex flex-wrap items-center gap-2"
      >
        {children}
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
            <FilterBadge
              key={phase}
              pressed={pressed}
              pressedClassName={getFeedbackPhaseAppearance(phase).pillClassName}
              onClick={() => onChange(pressed === true ? null : phase)}
            >
              <FeedbackPhaseName phase={phase} />
              <span className="tabular-nums">{count}</span>
            </FilterBadge>
          );
        })}
      </div>
      {openGroup && (
        <div
          role="group"
          aria-label={`Filter ${getFeedbackPhaseLabel(openGroup.phase)} by status`}
          className="flex items-start gap-2 pl-2"
        >
          <CornerDownRight
            className="mt-1.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <div className="flex flex-wrap items-center gap-2">
            {countByStatus(feedback, openGroup.statuses).map(
              ({ status, count }) => {
                const isPressed = value === status;
                return (
                  <FilterBadge
                    key={status}
                    pressed={isPressed}
                    pressedClassName={
                      getFeedbackStatusAppearance(status).pillClassName
                    }
                    // Without it, the phase around it is what is left.
                    onClick={() =>
                      onChange(isPressed ? openGroup.phase : status)
                    }
                  >
                    <FeedbackStatusName status={status} />
                    <span className="tabular-nums">{count}</span>
                  </FilterBadge>
                );
              },
            )}
          </div>
        </div>
      )}
    </div>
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
