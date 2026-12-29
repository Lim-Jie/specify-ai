const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const tokens = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const count = new Intl.NumberFormat("en-US");

const SMALLEST_AMOUNT = 0.01;

/** As in "$12.30". A cost under one cent is not shown as nothing. */
export function formatUsd(amount: number): string {
  if (amount > 0 && amount < SMALLEST_AMOUNT) {
    return `< ${dollars.format(SMALLEST_AMOUNT)}`;
  }
  return dollars.format(amount);
}

/** What some answers cost, and how many of them have no known price. */
export type UsageCost = {
  cost: number;
  turns: number;
  unpricedTurns: number;
};

/**
 * As in "$12.30", "$12.30+" while the price of some answers is not known, and
 * "Unknown" while none is.
 */
export function formatCost({ cost, turns, unpricedTurns }: UsageCost): string {
  if (unpricedTurns === 0) return formatUsd(cost);
  return unpricedTurns === turns ? "Unknown" : `${formatUsd(cost)}+`;
}

/** What a cost leaves out, or null when it holds everything. */
export function describeUnpriced({
  unpricedTurns,
}: Pick<UsageCost, "unpricedTurns">): string | null {
  if (unpricedTurns === 0) return null;
  return unpricedTurns === 1
    ? "Leaves out 1 answer, whose cost is not known."
    : `Leaves out ${count.format(unpricedTurns)} answers, whose cost is not known.`;
}

/** A price per million tokens, as in "$4" or "$0.20". */
export function formatTokenPrice(amount: number): string {
  return (Number.isInteger(amount) ? wholeDollars : dollars).format(amount);
}

/** As in "2.8M". */
export function formatTokens(count: number): string {
  return tokens.format(count);
}
