"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip";
import { Info } from "lucide-react";

type InfoTipProps = {
  /** What the tip is about, for a screen reader. */
  label: string;
  children: React.ReactNode;
};

/** An explanation that stays out of the way until someone wants it. */
export function InfoTip({ label, children }: InfoTipProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        className="rounded-full text-muted-foreground transition-colors hover:text-foreground"
      >
        <Info className="size-4" aria-hidden />
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{children}</TooltipContent>
    </Tooltip>
  );
}
