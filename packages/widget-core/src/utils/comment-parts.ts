/** Shorter than this, a full stop belongs to an abbreviation, not a sentence. */
const SHORTEST_SENTENCE = 12;

/**
 * A Feedback is one text. Its first line names it; written as a single
 * paragraph, its first sentence does.
 */
export function splitComment(comment: string) {
  const text = comment.trim();
  const lineEnd = text.indexOf("\n");
  const titleEnd = lineEnd === -1 ? findSentenceEnd(text) : lineEnd;
  return {
    title: text.slice(0, titleEnd).trim(),
    description: text.slice(titleEnd).trim(),
  };
}

function findSentenceEnd(text: string) {
  for (const { index } of text.matchAll(/[.!?](?=\s+\p{Lu})/gu)) {
    if (index >= SHORTEST_SENTENCE) return index + 1;
  }
  return text.length;
}
