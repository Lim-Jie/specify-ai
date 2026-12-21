type Active = { name: string; lastActiveAt: Date | null };

/** Whoever was active last comes first, those who never were by name. */
export function sortByLastActive<T extends Active>(people: readonly T[]): T[] {
  return [...people].sort(
    (a, b) =>
      (b.lastActiveAt?.getTime() ?? 0) - (a.lastActiveAt?.getTime() ?? 0) ||
      a.name.localeCompare(b.name),
  );
}
