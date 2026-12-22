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

const SMALLEST_AMOUNT = 0.01;

/** As in "$12.30". A cost under one cent is not shown as nothing. */
export function formatUsd(amount: number): string {
  if (amount > 0 && amount < SMALLEST_AMOUNT) {
    return `< ${dollars.format(SMALLEST_AMOUNT)}`;
  }
  return dollars.format(amount);
}

/** A price per million tokens, as in "$4" or "$0.20". */
export function formatTokenPrice(amount: number): string {
  return (Number.isInteger(amount) ? wholeDollars : dollars).format(amount);
}

/** As in "2.8M". */
export function formatTokens(count: number): string {
  return tokens.format(count);
}
