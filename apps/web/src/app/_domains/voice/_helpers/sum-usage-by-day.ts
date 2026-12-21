import {
  summarizeTokenUsage,
  type TokenUsageRow,
} from "./summarize-token-usage";

type DatedUsage = TokenUsageRow & { createdAt: Date };

type SumUsageByDayInput = {
  rows: readonly DatedUsage[];
  from: Date;
  to: Date;
  timeZone: string;
  usdToMyr: number;
};

const HALF_A_DAY_MS = 12 * 60 * 60 * 1000;

/**
 * The usage of each day from `from` up to `to`, the days without any included.
 * A `day` is a plain date in the time zone, as in "2026-12-21".
 */
export function sumUsageByDay({
  rows,
  from,
  to,
  timeZone,
  usdToMyr,
}: SumUsageByDayInput) {
  // This locale writes a date the ISO way.
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const byDay = new Map<string, DatedUsage[]>();
  // Half days, so the day a clock change makes shorter is not stepped over.
  for (let at = from.getTime(); at < to.getTime(); at += HALF_A_DAY_MS) {
    byDay.set(format.format(at), []);
  }
  byDay.set(format.format(to.getTime() - 1), []);
  for (const row of rows) byDay.get(format.format(row.createdAt))?.push(row);

  return [...byDay].map(([day, usage]) => {
    const { cost, inputTokens, outputTokens } = summarizeTokenUsage(
      usage,
      usdToMyr,
    );
    return { day, cost, inputTokens, outputTokens };
  });
}

export type DailyUsage = ReturnType<typeof sumUsageByDay>[number];
