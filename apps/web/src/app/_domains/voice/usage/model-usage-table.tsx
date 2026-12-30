import { getModelLabel } from "../_helpers/claude-models";
import { cn } from "@workspace/ui/lib/utils";
import { formatCost, formatTokens } from "../_helpers/format-usage";
import type { TokenUsageSummary } from "../_helpers/summarize-token-usage";
import { ModelIcon } from "./model-icon";
import { USAGE_SWATCHES } from "./usage-colors";

type ModelUsageTableProps = {
  models: TokenUsageSummary["models"];
};

/** What each model used and cost. */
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
              <span className="flex items-center gap-2">
                <ModelIcon model={row.model} />
                {getModelLabel(row.model)}
              </span>
            </td>
            <td className="pt-2 pl-3 text-right">
              {formatTokens(row.inputTokens)}
            </td>
            <td className="pt-2 pl-3 text-right">
              {formatTokens(row.outputTokens)}
            </td>
            <td className="pt-2 pl-3 text-right">{formatCost(row)}</td>
          </tr>
        ))}
      </tbody>
    </table>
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
