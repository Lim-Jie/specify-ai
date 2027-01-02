"use client";

import { InfoTip } from "@/app/_components/info-tip.client";
import {
  describeUnpriced,
  formatCost,
  type UsageCost,
} from "../_helpers/format-usage";

type EstimatedCostRowProps = {
  usage: UsageCost;
};

/** The sum under the tokens in and out. Sits in a `dl`. */
export function EstimatedCostRow({ usage }: EstimatedCostRowProps) {
  const unpriced = describeUnpriced(usage);
  return (
    <div className="flex items-center justify-between gap-3 border-t pt-3 font-medium">
      <dt className="flex items-center gap-1.5">
        Estimated cost
        <InfoTip label="How the cost is estimated">
          Tokens in × the input price of the model, plus tokens out × its output
          price, in US dollars. Cached tokens have a lower price. On an API key,
          this is about what its provider bills. On a subscription, it is what
          an API key would have cost.
        </InfoTip>
      </dt>
      <dd className="text-right tabular-nums">
        {formatCost(usage)}
        {unpriced && (
          <span className="block text-sm font-normal text-muted-foreground">
            {unpriced}
          </span>
        )}
      </dd>
    </div>
  );
}
