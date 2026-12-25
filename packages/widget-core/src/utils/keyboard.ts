/**
 * Whether a key press belongs to a word still being chosen in an input method,
 * as for Chinese, Japanese or Korean: its Escape closes the word list and its
 * Enter confirms the word, so neither should cancel or submit anything.
 */
export function isComposing(event: KeyboardEvent) {
  // A browser may end the composition before the key that ends it, so
  // `isComposing` is false on that key; its `keyCode` is still 229.
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- no other property marks that key
  return event.isComposing || event.keyCode === 229;
}
