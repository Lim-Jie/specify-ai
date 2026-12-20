/** One decimal, as in "1.2 s", or "N/A" while nothing was measured. */
export function formatSeconds(milliseconds: number | null): string {
  return milliseconds === null
    ? "N/A"
    : `${(milliseconds / 1000).toFixed(1)} s`;
}
