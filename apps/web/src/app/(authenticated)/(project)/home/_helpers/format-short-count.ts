const compact = new Intl.NumberFormat("en-US", { notation: "compact" });

/** As in "100" or "1.5k": four characters at most, to fit in a circle. */
export function formatShortCount(count: number): string {
  return compact.format(count).replace("K", "k");
}
