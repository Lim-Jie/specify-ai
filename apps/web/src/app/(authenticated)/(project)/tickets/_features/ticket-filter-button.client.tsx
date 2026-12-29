"use client";

import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import {
  listChosenLabels,
  type TicketFilterOption,
} from "../_helpers/ticket-filter-options";

type TicketFilterButtonProps<T extends string> = Omit<
  ComponentProps<typeof Button>,
  "children"
> & {
  label: string;
  options: TicketFilterOption<T>[];
  values: T[];
};

/** Opens a filter, and says what it is set to. */
export function TicketFilterButton<T extends string>({
  label,
  options,
  values,
  className,
  ...props
}: TicketFilterButtonProps<T>) {
  const [firstLabel, ...otherLabels] = listChosenLabels(options, values);

  return (
    <Button
      variant="outline"
      size="sm"
      {...props}
      className={cn(
        "max-w-64",
        values.length > 0 && "border-foreground/30 bg-accent",
        className,
      )}
    >
      <span className="truncate">
        {label}
        {firstLabel !== undefined && `: ${firstLabel}`}
      </span>
      {otherLabels.length > 0 && (
        <span className="text-muted-foreground tabular-nums">
          +{otherLabels.length}
        </span>
      )}
      <ChevronDown className="opacity-60" />
    </Button>
  );
}
