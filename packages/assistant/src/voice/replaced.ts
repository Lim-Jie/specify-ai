import type { SuggestedChange } from "@workspace/voice-protocol";

import type { SavedComment } from "./saved-groups.js";

type Written = SavedComment & {
  /** The comments whose changes were on show when it was written. */
  madeOn: readonly string[];
};

/** Whether the two set one thing, such as `height` and `min-height` do. */
function isSameProperty(one: string | null, other: string | null) {
  const [a, b] = [one, other].map((name) =>
    (name ?? "").replace(/^(min|max)-/, ""),
  );
  return a === b;
}

/** Both of these cannot be had. Two new elements can stand side by side. */
function areAtOdds(a: SuggestedChange, b: SuggestedChange) {
  return (
    a.kind === b.kind &&
    a.kind !== "add" &&
    a.selector === b.selector &&
    a.after !== b.after &&
    isSameProperty(a.property, b.property)
  );
}

/**
 * Leaves out a comment when a newer one, written without it in sight, changes
 * the same thing: two designs of one section would show as neither. A comment
 * written on top of another one goes with it. `comments` has the oldest first.
 */
export function withoutReplaced(comments: readonly Written[]) {
  return comments.reduceRight<Written[]>((kept, comment) => {
    const isReplaced = kept.some(
      (newer) =>
        !newer.madeOn.includes(comment.id) &&
        newer.changes.some((change) =>
          comment.changes.some((one) => areAtOdds(one, change)),
        ),
    );
    return isReplaced ? kept : [comment, ...kept];
  }, []);
}
