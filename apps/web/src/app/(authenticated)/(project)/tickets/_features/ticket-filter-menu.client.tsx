"use client";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Fragment, type ReactNode } from "react";
import { getColumnSelectionState } from "../../inbox/_helpers/column-selection-state";
import {
  type TicketFilterOption,
  toggleFilterOption,
} from "../_helpers/ticket-filter-options";
import { TicketFilterButton } from "./ticket-filter-button.client";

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
  /** Said in the menu when there is nothing to choose. */
  emptyMessage?: string;
};

/** A filter that takes several values, and says which on its button. */
export function TicketFilterMenu<T extends string>({
  label,
  options,
  values,
  onChange,
  emptyMessage,
}: TicketFilterMenuProps<T>) {
  const chosen = new Set<string>(values);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <TicketFilterButton label={label} options={options} values={values} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-72">
        {options.length === 0 && (
          <DropdownMenuItem disabled>{emptyMessage}</DropdownMenuItem>
        )}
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
