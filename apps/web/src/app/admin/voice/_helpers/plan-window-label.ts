const LABELS: Record<string, string> = {
  five_hour: "5-hour limit",
  seven_day: "Weekly limit",
  seven_day_opus: "Weekly limit, Opus",
  seven_day_sonnet: "Weekly limit, Sonnet",
};

/** Claude may report a window this map has not heard of yet. */
export function planWindowLabel(name: string): string {
  const words = name.replaceAll("_", " ");
  return LABELS[name] ?? words.charAt(0).toUpperCase() + words.slice(1);
}
