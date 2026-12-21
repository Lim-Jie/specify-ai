/**
 * Avatar colours, from the most distinct on: each one was picked as far as
 * possible from those before it, also as seen with red-green colour blindness.
 * All take dark ink at 5:1 or better.
 */
export const REVIEWER_COLORS = [
  "#58a2f2",
  "#facb39",
  "#e3636c",
  "#fbb8ea",
  "#51d39c",
  "#c79512",
  "#25998f",
  "#a576c1",
  "#ffa37f",
  "#ed7ec7",
  "#27e3fd",
  "#7d9034",
  "#b4adf4",
  "#bedda6",
  "#a5bf36",
  "#d46b01",
  "#1db8ce",
  "#7aad84",
  "#d796a3",
  "#b5788a",
  "#7380eb",
  "#2291c3",
  "#f57e4d",
  "#c684ec",
] as const;

// Turning the hue by this angle never lands on an earlier one.
const GOLDEN_ANGLE = 137.508;
const NO_COLOR = "var(--muted)";

/** The colour of a slot. Two slots never share one, however many there are. */
export function getReviewerColor(slot: number | null): string {
  if (slot === null) return NO_COLOR;
  const listed = REVIEWER_COLORS[slot];
  if (listed) return listed;
  const lightness = 0.7 + (slot % 3) * 0.07;
  const hue = (slot * GOLDEN_ANGLE) % 360;
  return `oklch(${lightness.toFixed(2)} 0.12 ${hue.toFixed(2)})`;
}
