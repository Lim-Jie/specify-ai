/**
 * The start of a text, of `length` characters at most and never ending on half
 * an emoji: a database, an AI provider or a screen may refuse that half.
 */
export function cutText(text: string, length: number) {
  return text.slice(0, length).replace(/[\uD800-\uDBFF]$/, "");
}
