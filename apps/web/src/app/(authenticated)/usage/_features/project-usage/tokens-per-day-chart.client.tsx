"use client";

import { formatTokens } from "@/app/_domains/voice/_helpers/format-usage";
import type { DailyUsage } from "@/app/_domains/voice/_helpers/sum-usage-by-day";
import {
  USAGE_CHART_CONFIG,
  USAGE_SWATCHES,
} from "@/app/_domains/voice/usage/usage-colors";
import { ChartContainer, ChartTooltip } from "@workspace/ui/components/chart";
import { cn } from "@workspace/ui/lib/utils";
import { format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

type TokensPerDayChartProps = {
  days: DailyUsage[];
};

// Far fewer tokens come out than go in: without a floor, no one sees them.
const MIN_OUTPUT_HEIGHT = 4;

/** The tokens out of each day, stacked on the tokens in. */
export function TokensPerDayChart({ days }: TokensPerDayChartProps) {
  return (
    <ChartContainer
      config={USAGE_CHART_CONFIG}
      className="aspect-auto h-44 w-full"
    >
      <BarChart data={days} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="day"
          tickFormatter={(day: string) => format(parseISO(day), "MMM d")}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
        />
        <YAxis
          tickFormatter={formatTokens}
          tickLine={false}
          axisLine={false}
          width={44}
          tickCount={3}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const day = payload?.[0]?.payload as DailyUsage | undefined;
            return active && day ? <DayTooltip day={day} /> : null;
          }}
        />
        <Bar
          dataKey="inputTokens"
          stackId="tokens"
          fill="var(--color-input)"
          maxBarSize={24}
          isAnimationActive={false}
        />
        <Bar
          dataKey="outputTokens"
          stackId="tokens"
          fill="var(--color-output)"
          minPointSize={(_, index) =>
            days[index]?.outputTokens ? MIN_OUTPUT_HEIGHT : 0
          }
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}

type DayTooltipProps = {
  day: DailyUsage;
};

function DayTooltip({ day }: DayTooltipProps) {
  return (
    <div className="flex min-w-44 flex-col gap-1 rounded-lg border bg-popover px-3.5 py-2.5 text-sm shadow-md">
      <p className="text-muted-foreground">
        {format(parseISO(day.day), "EEEE, MMM d")}
      </p>
      {/* In the order of the stack, top to bottom. */}
      <TooltipRow
        swatchClassName={USAGE_SWATCHES.output}
        label="Tokens out"
        tokens={day.outputTokens}
      />
      <TooltipRow
        swatchClassName={USAGE_SWATCHES.input}
        label="Tokens in"
        tokens={day.inputTokens}
      />
    </div>
  );
}

type TooltipRowProps = {
  swatchClassName: string;
  label: string;
  tokens: number;
};

function TooltipRow({ swatchClassName, label, tokens }: TooltipRowProps) {
  return (
    <p className="flex items-center gap-1.5">
      <span
        className={cn("size-2 rounded-full", swatchClassName)}
        aria-hidden
      />
      {label}
      <span className="ml-auto pl-3 font-medium tabular-nums">
        {formatTokens(tokens)}
      </span>
    </p>
  );
}
