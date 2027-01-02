import type { ChartConfig } from "@workspace/ui/components/chart";

/** Told apart in both themes, also with a colour vision deficiency. */
export const USAGE_CHART_CONFIG = {
  input: { label: "Tokens in", color: "var(--chart-5)" },
  output: { label: "Tokens out", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** The same two colours beside a label. */
export const USAGE_SWATCHES = {
  input: "bg-chart-5",
  output: "bg-chart-1",
};
