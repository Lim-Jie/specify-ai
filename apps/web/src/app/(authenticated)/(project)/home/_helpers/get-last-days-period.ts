import type { BillingPeriod } from "@/app/_domains/voice/_helpers/billing-periods";
import { addDays, startOfDay } from "date-fns";

/**
 * The last `days` days up to the end of today, which is one of them. Days
 * follow the time zone this runs in, as billing months do: call it in the
 * browser.
 */
export function getLastDaysPeriod(days: number, now: Date): BillingPeriod {
  return {
    from: startOfDay(addDays(now, 1 - days)),
    to: startOfDay(addDays(now, 1)),
  };
}
