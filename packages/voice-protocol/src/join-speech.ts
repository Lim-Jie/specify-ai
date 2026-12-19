/** Whatever the recogniser puts after one of these, the sentence goes on. */
const UNFINISHED =
  /\b(?:u[hm]+|er+m?|a|an|the|and|or|but|of|to|my|your|our|their|its|I),?[.…—]+$/i;
/** What carries a sentence on rather than opens one. */
const CONTINUES =
  /^(?:(?:[Oo]f|[Tt]han|[Oo]r|[Aa]nd|[Bb]ut|[Bb]ecause)\b|\p{Ll})/u;
/** "I'm" and "FAQ", unlike a word that only opens a sentence. */
const KEEPS_CAPITAL = /^(?:I\b|\p{Lu}{2})/u;

/**
 * Makes one text of what a recogniser heard in pieces. It closes each piece
 * with a full stop and opens the next with a capital, though the speaker only
 * paused: "change the color." and "Of a button." are one sentence.
 */
export function joinSpeech(...pieces: string[]) {
  return pieces
    .flatMap(splitPieces)
    .reduce((text, piece) => (text === "" ? piece : joinTwo(text, piece)), "");
}

/** LiveKit puts a space between pieces that start with one of their own. */
function splitPieces(text: string) {
  return text
    .trim()
    .split(/\s{2,}/)
    .filter((piece) => piece !== "");
}

function joinTwo(text: string, next: string) {
  const isPause =
    UNFINISHED.test(text) || (text.endsWith(".") && CONTINUES.test(next));
  if (!isPause) return `${text} ${next}`;
  const rest = KEEPS_CAPITAL.test(next)
    ? next
    : next.charAt(0).toLowerCase() + next.slice(1);
  return `${text.replace(/[.…—]+$/, "")} ${rest}`;
}
