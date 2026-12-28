"use client";

import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { getColumnSelectionState } from "../../inbox/_helpers/column-selection-state";
import {
  listChosenLabels,
  type TicketFilterOption,
  toggleFilterOption,
} from "../_helpers/ticket-filter-options";

/** `label` names an option on the button, `content` shows it in the menu. */
export type TicketFilterMenuOption<T extends string> = TicketFilterOption<T> & {
  content: ReactNode;
  /** One of the group above it. */
  isIndented?: boolean;
  isAfterSeparator?: boolean;
};

type TicketFilterMenuProps<T extends string> = {
  label: string;
  options: TicketFilterMenuOption<T>[];
  /** Empty for all of them. */
  values: T[];
  onChange: (values: T[]) => void;
};

/** A filter that takes several values, and says which on its button. */
export function TicketFilterMenu<T extends string>({
  label,
  options,
  values,
  onChange,
}: TicketFilterMenuProps<T>) {
  const [firstLabel, ...otherLabels] = listChosenLabels(options, values);
  const chosen = new Set<string>(values);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "max-w-64",
            values.length > 0 && "border-foreground/30 bg-accent",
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
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-72">
        {options.map((option) => (
          <Fragment key={option.values.join()}>
            {option.isAfterSeparator && <DropdownMenuSeparator />}
            <DropdownMenuCheckboxItem
              checked={getColumnSelectionState(option.values, chosen)}
              onCheckedChange={() =>
                onChange(toggleFilterOption(values, option))
              }
              // Stays open for the next value.
              onSelect={(event) => event.preventDefault()}
              // Its icon stands under the name of its group.
              className={option.isIndented ? "pl-14" : undefined}
            >
              {option.content}
            </DropdownMenuCheckboxItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
