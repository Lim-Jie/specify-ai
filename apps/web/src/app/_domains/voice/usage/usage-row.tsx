import { cn } from "@workspace/ui/lib/utils";
import { formatCost, formatTokens } from "../_helpers/format-usage";
import type { TokenUsageTotals } from "../_helpers/summarize-token-usage";
import { USAGE_SWATCHES } from "./usage-colors";

type UsageRowProps = {
  usage: TokenUsageTotals;
  direction: "input" | "output";
};

/** The tokens in or the tokens out, and what they come to. Sits in a `dl`. */
export function UsageRow({ usage, direction }: UsageRowProps) {
  const isInput = direction === "input";
  return (
    <div className="grid grid-cols-[1fr_auto_5.5rem] items-baseline gap-3">
      <dt className="flex min-w-0 items-baseline gap-2">
        <span
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            USAGE_SWATCHES[direction],
          )}
          aria-hidden
        />
        <span>
          {isInput ? "Tokens in" : "Tokens out"}
          {isInput && usage.cachedInputTokens > 0 && (
            <span className="block text-sm text-muted-foreground">
              {formatTokens(usage.cachedInputTokens)} from cache
            </span>
          )}
        </span>
      </dt>
      <dd className="text-right tabular-nums">
        {formatTokens(isInput ? usage.inputTokens : usage.outputTokens)}
      </dd>
      <dd className="text-right text-muted-foreground tabular-nums">
        {formatCost({
          ...usage,
          cost: isInput ? usage.inputCost : usage.outputCost,
        })}
      </dd>
    </div>
  );
}
