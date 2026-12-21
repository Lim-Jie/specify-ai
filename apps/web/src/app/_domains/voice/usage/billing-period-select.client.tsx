"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import {
  type BillingPeriod,
  formatBillingPeriod,
} from "../_helpers/billing-periods";

type BillingPeriodSelectProps = {
  periods: BillingPeriod[];
  /** Null stands for all of them. */
  value: BillingPeriod | null;
  onChange: (period: BillingPeriod | null) => void;
  hasAllTime?: boolean;
};

const ALL_TIME = "all";

export function BillingPeriodSelect({
  periods,
  value,
  onChange,
  hasAllTime = false,
}: BillingPeriodSelectProps) {
  return (
    <Select
      value={value ? toKey(value) : ALL_TIME}
      onValueChange={(key) =>
        onChange(periods.find((period) => toKey(period) === key) ?? null)
      }
    >
      <SelectTrigger aria-label="Billing month">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {hasAllTime && <SelectItem value={ALL_TIME}>All time</SelectItem>}
        {periods.map((period) => (
          <SelectItem key={toKey(period)} value={toKey(period)}>
            {formatBillingPeriod(period)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function toKey({ from }: BillingPeriod): string {
  return from.toISOString();
}
