const exact = new Intl.NumberFormat("en-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "RM 1,250.00", for sums. */
export function formatSum(amount: number) {
  return `RM ${exact.format(amount)}`;
}

/** "RM 48", for a price on its own. */
export function formatPrice(amount: number) {
  return `RM ${amount.toLocaleString("en-MY")}`;
}
