import {
  MAX_SUGGESTED_CHANGES,
  type SuggestedChange,
  SuggestedChangesSchema,
} from "@workspace/voice-protocol";

// What the voice assistant tried on its copy of the page and the Reviewer
// liked: a recommendation. The DB column is Json, null on any other Feedback.
export { MAX_SUGGESTED_CHANGES, SuggestedChangesSchema };
export type { SuggestedChange };

const CHANGE_NAMES = {
  text: "Text",
  move: "Position",
  hide: "Visibility",
  add: "New element",
} satisfies Record<Exclude<SuggestedChange["kind"], "style">, string>;

/** The stored changes, empty for a Feedback without any or an unreadable value. */
export function readSuggestedChanges(stored: unknown): SuggestedChange[] {
  const parsed = SuggestedChangesSchema.safeParse(stored);
  return parsed.success ? parsed.data : [];
}

/** What a change touches: the CSS property of a style, a word for the others. */
export function getSuggestedChangeName({
  kind,
  property,
}: Pick<SuggestedChange, "kind" | "property">): string {
  return kind === "style" ? (property ?? "Style") : CHANGE_NAMES[kind];
}
