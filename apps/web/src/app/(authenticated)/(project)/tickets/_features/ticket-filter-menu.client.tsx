"use client";

import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

type TicketFilterMenuProps<T extends string> = {
  label: string;
  /** `label` names a value on the button, `content` shows it in the menu. */
  options: { value: T; label: string; content: ReactNode }[];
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
  const chosen = options.find((option) => values.includes(option.value));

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
            {values.length > 0 && `: ${chosen?.label ?? "Unknown"}`}
          </span>
          {values.length > 1 && (
            <span className="text-muted-foreground tabular-nums">
              +{values.length - 1}
            </span>
          )}
          <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-72">
        {options.map((option) => {
          const isChecked = values.includes(option.value);
          return (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={isChecked}
              onCheckedChange={() =>
                onChange(
                  isChecked
                    ? values.filter((value) => value !== option.value)
                    : [...values, option.value],
                )
              }
              // Stays open for the next value.
              onSelect={(event) => event.preventDefault()}
            >
              {option.content}
            </DropdownMenuCheckboxItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
