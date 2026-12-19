/** About four seconds of speech, which takes the model under a second. */
const LONGEST_PIECE = 70;

/**
 * Cuts a long sentence at its commas. Its first words are then heard sooner,
 * and the model is free again soon after the User speaks over it.
 */
export function splitSentence(sentence: string) {
  const pieces: string[] = [];
  let piece = "";
  for (const clause of sentence.trim().split(/(?<=[,;:])\s+/)) {
    const longer = piece ? `${piece} ${clause}` : clause;
    if (piece && longer.length > LONGEST_PIECE) {
      pieces.push(piece);
      piece = clause;
    } else {
      piece = longer;
    }
  }
  return piece ? [...pieces, piece] : pieces;
}
