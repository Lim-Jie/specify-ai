import type { ChartConfig } from "@workspace/ui/components/chart";

/** Told apart in both themes, also with a colour vision deficiency. */
export const USAGE_CHART_CONFIG = {
  input: {
    label: "Tokens in",
    theme: { light: "#257de0", dark: "#338ced" },
  },
  output: {
    label: "Tokens out",
    theme: { light: "#f47230", dark: "#e76624" },
  },
} satisfies ChartConfig;

/** The same two colours beside a label. */
export const USAGE_SWATCHES = {
  input: "bg-[#257de0] dark:bg-[#338ced]",
  output: "bg-[#f47230] dark:bg-[#e76624]",
};
