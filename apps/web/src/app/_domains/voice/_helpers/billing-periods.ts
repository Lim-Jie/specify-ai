import {
  addMonths,
  differenceInCalendarMonths,
  format,
  startOfDay,
  startOfMonth,
} from "date-fns";

/** From its first instant up to, and without, the first of the next one. */
export type BillingPeriod = { from: Date; to: Date };

type ListBillingPeriodsInput = {
  /** One billing month starts here, and the others a whole month away from it. */
  startsAt: Date | null;
  firstUsageAt: Date | null;
  now: Date;
};

/**
 * The billing months with something to show, the one `now` is in first. Usage
 * from before `startsAt` gets its months too, so none of it goes missing. Days
 * follow the time zone this runs in: call it in the browser.
 */
export function listBillingPeriods({
  startsAt,
  firstUsageAt,
  now,
}: ListBillingPeriodsInput): [BillingPeriod, ...BillingPeriod[]] {
  // While no start is set, a billing month is a calendar month.
  const anchor = startsAt ?? startOfMonth(now);
  // Counted from the anchor each time: a start on the 31st comes back to the
  // 31st after a shorter month.
  const periodAt = (month: number): BillingPeriod => ({
    from: addMonths(anchor, month),
    to: addMonths(anchor, month + 1),
  });

  let month = differenceInCalendarMonths(now, anchor);
  if (periodAt(month).from > now) month -= 1;

  const current = periodAt(month);
  const earlier: BillingPeriod[] = [];
  let { from } = current;
  while (firstUsageAt && firstUsageAt < from) {
    month -= 1;
    const period = periodAt(month);
    earlier.push(period);
    from = period.from;
  }
  return [current, ...earlier];
}

/** As in "Dec 1 to Dec 31, 2026", with the time when it is not midnight. */
export function formatBillingPeriod({ from, to }: BillingPeriod): string {
  if (startOfDay(from).getTime() !== from.getTime()) {
    return `${format(from, "MMM d, h:mm a")} to ${format(to, "MMM d, yyyy, h:mm a")}`;
  }
  const lastDay = new Date(to.getTime() - 1);
  return `${format(from, "MMM d")} to ${format(lastDay, "MMM d, yyyy")}`;
}
