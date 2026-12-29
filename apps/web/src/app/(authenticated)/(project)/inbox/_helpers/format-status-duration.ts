const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

/** How long a Status lasted, in its two largest units: "45m", "2h", "3d 5h". */
export function formatStatusDuration(from: Date, to: Date) {
  const total = Math.floor((to.getTime() - from.getTime()) / 60_000);
  if (total < 1) return "<1m";

  const days = Math.floor(total / MINUTES_PER_DAY);
  const hours = Math.floor((total % MINUTES_PER_DAY) / MINUTES_PER_HOUR);
  const minutes = total % MINUTES_PER_HOUR;

  return [
    days > 0 && `${days}d`,
    hours > 0 && `${hours}h`,
    days === 0 && minutes > 0 && `${minutes}m`,
  ]
    .filter(Boolean)
    .join(" ");
}
