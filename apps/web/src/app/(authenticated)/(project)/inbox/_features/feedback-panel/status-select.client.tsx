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
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";

const ARCHIVED = FeedbackStatusEnum.enum.closed;

type StatusSelectProps = {
  feedbackId: string;
  value: string;
  shape?: "pill" | "rounded";
};

export function StatusSelect({
  feedbackId,
  value,
  shape = "pill",
}: StatusSelectProps) {
  const { updateStatus } = useFeedbackMutations();
  const appearance = getFeedbackStatusAppearance(value);
  const StatusIcon = appearance.icon;
  const parsed = FeedbackStatusEnum.safeParse(value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-80",
            shape === "pill" ? "rounded-full" : "rounded",
            appearance.pillClassName,
          )}
        >
          <StatusIcon className="size-3.5" />
          {parsed.success ? getFeedbackStatusLabel(parsed.data) : value}
          <ChevronDown className="size-3 opacity-60" />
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
