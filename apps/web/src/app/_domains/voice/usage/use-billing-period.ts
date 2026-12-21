import { useState } from "react";
import {
  type BillingPeriod,
  listBillingPeriods,
} from "../_helpers/billing-periods";

type UsageSettings = {
  billingStartsAt: Date | null;
  firstUsageAt: Date | null;
};

/** The billing months to choose from and the chosen one, at first the current. */
export function useBillingPeriod({
  billingStartsAt,
  firstUsageAt,
}: UsageSettings) {
  const [chosen, setChosen] = useState<BillingPeriod | null>(null);
  const periods = listBillingPeriods({
    startsAt: billingStartsAt,
    firstUsageAt,
    now: new Date(),
  });
  // A choice can be gone, once the settings move the months.
  const period =
    periods.find(({ from }) => from.getTime() === chosen?.from.getTime()) ??
    periods[0];
  return { periods, period, setPeriod: setChosen };
}
