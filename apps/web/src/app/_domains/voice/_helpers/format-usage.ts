const ringgit = new Intl.NumberFormat("en-MY", {
  style: "currency",
  currency: "MYR",
});
const tokens = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const SMALLEST_AMOUNT = 0.01;

/** As in "RM 12.30". A cost under one sen is not shown as nothing. */
export function formatRinggit(amount: number): string {
  if (amount > 0 && amount < SMALLEST_AMOUNT) {
    return `< ${ringgit.format(SMALLEST_AMOUNT)}`;
  }
  return ringgit.format(amount);
}

/** As in "2.8M". */
export function formatTokens(count: number): string {
  return tokens.format(count);
}
