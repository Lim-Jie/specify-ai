/** The later of two moments, either of which may never have come. */
export function getLatestDate(a: Date | null, b: Date | null): Date | null {
  if (!a || !b) return a ?? b;
  return a > b ? a : b;
}
