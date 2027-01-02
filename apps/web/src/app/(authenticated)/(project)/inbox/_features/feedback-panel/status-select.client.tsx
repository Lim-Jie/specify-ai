"use client";

import { useFeedbackMutations } from "@/app/(authenticated)/(project)/inbox/_features/feedback-mutations/use-feedback-mutations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import {
  FeedbackPhaseName,
  FeedbackStatusName,
} from "@/app/_domains/feedback/_components/feedback-status-name";
import {
  getFeedbackPhaseLabel,
  PHASE_GROUPS,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import { readFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";

const ARCHIVED = FeedbackStatusEnum.enum.closed;

type StatusSelectProps = {
  feedbackId: string;
  value: string;
  /** Quiet in a table, where a badge in every row is too much. */
  look?: "badge" | "quiet";
};

export function StatusSelect({
  feedbackId,
  value,
  look = "badge",
}: StatusSelectProps) {
  const { updateStatus } = useFeedbackMutations();
  const appearance = getFeedbackStatusAppearance(value);
  const StatusIcon = appearance.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8.5 cursor-pointer items-center gap-2 border text-sm whitespace-nowrap outline-ring transition-colors focus-visible:outline-2",
            look === "badge"
              ? ["rounded-full px-3 font-medium", appearance.pillClassName]
              : "-ml-2 rounded-md border-transparent px-2 hover:border-input data-[state=open]:border-input",
          )}
        >
          <StatusIcon
            className={cn(
              "size-4 shrink-0",
              look === "quiet" && appearance.iconClassName,
            )}
          />
          {readFeedbackStatusLabel(value)}
          <ChevronDown
            className={cn(
              "size-4 opacity-60",
              // The frame under the pointer is the hint, a finger has none.
              look === "quiet" && "hidden pointer-coarse:block",
            )}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(status) =>
            updateStatus(feedbackId, FeedbackStatusEnum.parse(status))
          }
        >
          {PHASE_GROUPS.map(({ phase, statuses, isDivided }) => {
            const items = statuses.map((status) => (
              <DropdownMenuRadioItem
                key={status}
                value={status}
                // Its icon stands under the name of its phase.
                className={isDivided ? "pl-13.5" : undefined}
              >
                <FeedbackStatusName status={status} />
              </DropdownMenuRadioItem>
            ));
            if (!isDivided) return items;
            return (
              <DropdownMenuGroup
                key={phase}
                aria-label={getFeedbackPhaseLabel(phase)}
              >
                <DropdownMenuLabel
                  inset
                  className="flex items-center gap-2 font-normal text-muted-foreground"
                >
                  <FeedbackPhaseName phase={phase} />
                </DropdownMenuLabel>
                {items}
              </DropdownMenuGroup>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuRadioItem value={ARCHIVED}>
            <FeedbackStatusName status={ARCHIVED} />
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
