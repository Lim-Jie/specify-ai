// The colours are listed from the most distinct on, so a small group keeps the
// first few people of a Project far apart and still leaves the choice to chance.
const GROUP_SIZE = 4;

/** A random colour slot that nobody in `taken` has. */
export function pickReviewerColorSlot(
  taken: readonly (number | null)[],
  random: () => number = Math.random,
): number {
  const used = new Set(taken);
  for (let start = 0; ; start += GROUP_SIZE) {
    const free = Array.from(
      { length: GROUP_SIZE },
      (_, index) => start + index,
    ).filter((slot) => !used.has(slot));
    const picked = free[Math.floor(random() * free.length)];
    if (picked !== undefined) return picked;
  }
}
