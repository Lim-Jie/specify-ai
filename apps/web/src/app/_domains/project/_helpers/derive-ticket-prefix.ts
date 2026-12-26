const FALLBACK_PREFIX = "SPC";

/**
 * The ticket prefix a new Project gets: the first three ASCII letters of its
 * name, upper case, or `SPC` when the name has fewer than three. Every derived
 * prefix has three letters, so one with a letter added never equals another
 * Project's derived one. The migration
 * that introduced ticket IDs applies the same rule in SQL.
 */
export function deriveTicketPrefix(projectName: string) {
  const letters = projectName.replace(/[^A-Za-z]/g, "");
  if (letters.length < 3) return FALLBACK_PREFIX;
  return letters.slice(0, 3).toUpperCase();
}
