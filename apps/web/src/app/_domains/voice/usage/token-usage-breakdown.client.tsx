"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@workspace/ui/components/chart";
import { Pie, PieChart } from "recharts";
import { formatTokens } from "../_helpers/format-usage";
import type { TokenUsageSummary } from "../_helpers/summarize-token-usage";
import { EstimatedCostRow } from "./estimated-cost-row.client";
import { ModelUsageTable } from "./model-usage-table";
import { USAGE_CHART_CONFIG } from "./usage-colors";
import { UsageRow } from "./usage-row";

type TokenUsageBreakdownProps = {
  usage: TokenUsageSummary;
  usdToMyr: number;
};

// Far fewer tokens come out than go in: without a floor, no one sees them.
const MIN_SLICE_ANGLE = 12;

/** Tokens in and out, what each comes to, and the sum, in all and per model. */
export function TokenUsageBreakdown({
  usage,
  usdToMyr,
}: TokenUsageBreakdownProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
        <TokenDonut usage={usage} />
        <dl className="flex min-w-56 flex-1 flex-col gap-3 text-sm">
          <UsageRow usage={usage} direction="input" />
          <UsageRow usage={usage} direction="output" />
          <EstimatedCostRow cost={usage.cost} usdToMyr={usdToMyr} />
        </dl>
      </div>

      <ModelUsageTable models={usage.models} />
    </div>
  );
}

type TokenDonutProps = {
  usage: TokenUsageSummary;
};

function TokenDonut({ usage }: TokenDonutProps) {
  const total = usage.inputTokens + usage.outputTokens;
  return (
    <div className="relative mx-auto size-40 shrink-0">
      <ChartContainer
        config={USAGE_CHART_CONFIG}
        className="aspect-square size-full"
        aria-hidden
      >
        <PieChart>
          <ChartTooltip
            content={<ChartTooltipContent nameKey="direction" hideLabel />}
          />
          <Pie
            data={[
              {
                direction: "input",
                tokens: usage.inputTokens,
                fill: "var(--color-input)",
              },
              {
                direction: "output",
                tokens: usage.outputTokens,
                fill: "var(--color-output)",
              },
            ]}
            dataKey="tokens"
            nameKey="direction"
            innerRadius="70%"
            outerRadius="100%"
            minAngle={MIN_SLICE_ANGLE}
            startAngle={90}
            endAngle={-270}
            stroke="var(--card)"
            strokeWidth={2}
            isAnimationActive={false}
          />
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-semibold tabular-nums">
          {formatTokens(total)}
        </span>
        <span className="text-xs text-muted-foreground">tokens</span>
      </div>
    </div>
  );
}
