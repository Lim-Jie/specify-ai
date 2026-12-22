"use client";

import {
  formatTokens,
  formatUsd,
} from "@/app/_domains/voice/_helpers/format-usage";
import type { DailyUsage } from "@/app/_domains/voice/_helpers/sum-usage-by-day";
import { ChartContainer, ChartTooltip } from "@workspace/ui/components/chart";
import { format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

type DailyCostChartProps = {
  days: DailyUsage[];
};

const CHART_CONFIG = {
  cost: { label: "Cost", theme: { light: "#257de0", dark: "#338ced" } },
};

export function DailyCostChart({ days }: DailyCostChartProps) {
  return (
    <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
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
          tickFormatter={(cost: number) => `$${cost}`}
          tickLine={false}
          axisLine={false}
          width={52}
          tickCount={4}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const day = payload?.[0]?.payload as DailyUsage | undefined;
            return active && day ? <DayTooltip day={day} /> : null;
          }}
        />
        <Bar
          dataKey="cost"
          fill="var(--color-cost)"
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
    <div className="flex flex-col gap-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
      <p className="text-muted-foreground">
        {format(parseISO(day.day), "EEEE, MMM d")}
      </p>
      <p className="font-medium tabular-nums">{formatUsd(day.cost)}</p>
      <p className="text-muted-foreground tabular-nums">
        {formatTokens(day.inputTokens)} tokens in,{" "}
        {formatTokens(day.outputTokens)} out
      </p>
    </div>
  );
}
