"use client";

import { useFeedbackMutations } from "@/app/(authenticated)/(project)/inbox/_features/feedback-mutations/use-feedback-mutations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";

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
          {FeedbackStatusEnum.options.map((status) => {
            const { icon: OptionIcon, iconClassName } =
              getFeedbackStatusAppearance(status);
            return (
              <DropdownMenuRadioItem key={status} value={status}>
                <OptionIcon className={cn("size-3.5", iconClassName)} />
                {getFeedbackStatusLabel(status)}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
