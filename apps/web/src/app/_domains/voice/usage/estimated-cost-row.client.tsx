"use client";

import { InfoTip } from "@/app/_components/info-tip.client";
import { formatUsd } from "../_helpers/format-usage";

type EstimatedCostRowProps = {
  cost: number;
};

/** The sum under the tokens in and out. Sits in a `dl`. */
export function EstimatedCostRow({ cost }: EstimatedCostRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-t pt-3 font-medium">
      <dt className="flex items-center gap-1.5">
        Estimated cost
        <InfoTip label="How the cost is estimated">
          Tokens in × the input price of the model, plus tokens out × its output
          price, in US dollars. Cached tokens have a lower price. On an API key,
          this is about what Anthropic bills. On a Claude Code sign-in, it is
          what an API key would have cost.
        </InfoTip>
      </dt>
      <dd className="tabular-nums">{formatUsd(cost)}</dd>
    </div>
  );
}
