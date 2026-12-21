"use client";

import { InfoTip } from "@/app/_components/info-tip.client";
import { formatRinggit } from "../_helpers/format-usage";

type EstimatedCostRowProps = {
  cost: number;
  usdToMyr: number;
};

/** The sum under the tokens in and out. Sits in a `dl`. */
export function EstimatedCostRow({ cost, usdToMyr }: EstimatedCostRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-t pt-3 font-medium">
      <dt className="flex items-center gap-1.5">
        Estimated cost
        <InfoTip label="How the cost is estimated">
          Tokens in × the input price of the model, plus tokens out × its output
          price, at RM {usdToMyr.toFixed(2)} per US dollar. Cached tokens have a
          lower price. The assistant runs on a Claude plan, so this is what an
          API key would have cost, not a bill.
        </InfoTip>
      </dt>
      <dd className="tabular-nums">{formatRinggit(cost)}</dd>
    </div>
  );
}
