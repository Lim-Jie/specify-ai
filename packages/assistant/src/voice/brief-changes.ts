import type { SuggestedChange } from "@workspace/voice-protocol";
import {
  cutText,
  readPageRedactor,
  withoutPageSecrets,
} from "@workspace/widget-core";

import { byteLength } from "./rpc-reply.js";

/** For all of them together, which leaves room in a call for what else it says. */
const MAX_BYTES = 10_000;
const LONGEST = 300;
const SHORTEST = 10;

/**
 * The changes as told to the assistant, which needs the gist: the full ones go
 * to the board, and may be too long for a call.
 */
export function briefChanges(
  changes: readonly SuggestedChange[],
): SuggestedChange[] {
  // Before they are cut: half a secret is found by nobody.
  const safe = withoutPageSecrets(changes, readPageRedactor());
  let limit = LONGEST;
  let brief = safe.map((change) => shorten(change, limit));
  while (limit > SHORTEST && byteLength(JSON.stringify(brief)) > MAX_BYTES) {
    limit = Math.floor(limit / 2);
    brief = safe.map((change) => shorten(change, limit));
  }
  return brief;
}

function shorten(
  { kind, property, ...change }: SuggestedChange,
  limit: number,
): SuggestedChange {
  const cut = (text: string) =>
    text.length > limit ? `${cutText(text, limit - 1)}…` : text;
  return {
    kind,
    property,
    selector: cut(change.selector),
    label: cut(change.label),
    before: change.before && cut(change.before),
    after: cut(change.after),
  };
}
