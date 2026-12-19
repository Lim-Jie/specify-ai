/** Midnight UTC of the day `daysAgo` days before `now`. */
export function startOfUtcDay(now: Date, daysAgo = 0): Date {
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysAgo,
    ),
  );
}
