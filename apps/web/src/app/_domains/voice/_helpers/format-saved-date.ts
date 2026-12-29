/** The day a key was saved, as in "Dec 30, 2026". */
export function formatSavedDate(date: Date): string {
  return date.toLocaleDateString("en-US", { dateStyle: "medium" });
}
