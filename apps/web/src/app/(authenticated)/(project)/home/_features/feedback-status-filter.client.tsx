"use client";

import type { FeedbackStatus } from "@/app/_domains/feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import type { StatusCount } from "@/app/_domains/feedback/_helpers/count-by-status";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { cn } from "@workspace/ui/lib/utils";

type FeedbackStatusFilterProps<S extends FeedbackStatus> = {
  counts: StatusCount<S>[];
  /** Null for every status. */
  value: S | null;
  onChange: (status: S | null) => void;
  /** Before the badges, in the same row. */
  children?: React.ReactNode;
};

/** A badge per status. The one in use has the colour of its status. */
export function FeedbackStatusFilter<S extends FeedbackStatus>({
  counts,
  value,
  onChange,
  children,
}: FeedbackStatusFilterProps<S>) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      <div role="group" aria-label="Filter by status" className="contents">
        <FilterBadge
          isSelected={value === null}
          selectedClassName="border-foreground/30 bg-accent text-foreground"
          onClick={() => onChange(null)}
        >
          All
        </FilterBadge>
        {counts.map(({ status, count }) => {
          const appearance = getFeedbackStatusAppearance(status);
          const StatusIcon = appearance.icon;
          const isSelected = value === status;
          return (
            <FilterBadge
              key={status}
              isSelected={isSelected}
              selectedClassName={appearance.pillClassName}
              onClick={() => onChange(isSelected ? null : status)}
            >
              <StatusIcon
                className={cn("size-3.5", appearance.iconClassName)}
                aria-hidden
              />
              {getFeedbackStatusLabel(status)}
              <span className="tabular-nums">{count}</span>
            </FilterBadge>
          );
        })}
      </div>
    </div>
  );
}

type FilterBadgeProps = {
  isSelected: boolean;
  selectedClassName: string;
  onClick: () => void;
  children: React.ReactNode;
};

function FilterBadge({
  isSelected,
  selectedClassName,
  onClick,
  children,
}: FilterBadgeProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        isSelected
          ? selectedClassName
          : "bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
