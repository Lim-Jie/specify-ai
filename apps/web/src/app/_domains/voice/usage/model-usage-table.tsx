import { ClaudeIcon } from "@workspace/ui/components/icons/claude-icon";
import { getModelLabel } from "../_helpers/claude-models";
import { cn } from "@workspace/ui/lib/utils";
import { findModelPrice } from "../_helpers/claude-model-prices";
import {
  formatTokenPrice,
  formatTokens,
  formatUsd,
} from "../_helpers/format-usage";
import type { TokenUsageSummary } from "../_helpers/summarize-token-usage";
import { USAGE_SWATCHES } from "./usage-colors";

type ModelUsageTableProps = {
  models: TokenUsageSummary["models"];
};

/** What each model used and cost, with its price on an API key. */
export function ModelUsageTable({ models }: ModelUsageTableProps) {
  return (
    <table className="w-full text-xs sm:text-sm">
      <thead>
        <tr className="border-b text-xs text-muted-foreground">
          <th className="pb-2 text-left font-normal">Model</th>
          <TokensHeading direction="input">In</TokensHeading>
          <TokensHeading direction="output">Out</TokensHeading>
          <th className="pb-2 pl-3 text-right font-normal">Cost</th>
        </tr>
      </thead>
      <tbody>
        {models.map((row) => (
          <tr key={row.model} className="align-top tabular-nums">
            <td className="pt-2">
              <span className="flex items-start gap-2">
                <ClaudeIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {getModelLabel(row.model)}
                  <ModelPrice model={row.model} />
                </span>
              </span>
            </td>
            <td className="pt-2 pl-3 text-right">
              {formatTokens(row.inputTokens)}
            </td>
            <td className="pt-2 pl-3 text-right">
              {formatTokens(row.outputTokens)}
            </td>
            <td className="pt-2 pl-3 text-right">{formatUsd(row.cost)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type ModelPriceProps = {
  model: string;
};

function ModelPrice({ model }: ModelPriceProps) {
  const price = findModelPrice(model);
  if (!price) return null;
  return (
    <span className="block text-xs text-muted-foreground">
      {formatTokenPrice(price.input)} in, {formatTokenPrice(price.output)} out
      per 1M tokens
    </span>
  );
}

type TokensHeadingProps = {
  direction: "input" | "output";
  children: React.ReactNode;
};

/** With the colour it has in the chart, so the table is its legend. */
function TokensHeading({ direction, children }: TokensHeadingProps) {
  return (
    <th className="pb-2 pl-3 text-right font-normal">
      <span className="inline-flex items-center gap-1.5">
        <span
          className={cn("size-2 rounded-full", USAGE_SWATCHES[direction])}
          aria-hidden
        />
        {children}
      </span>
    </th>
  );
}
