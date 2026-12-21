export type CodeLanguage =
  | "HTML"
  | "HTTP"
  | "JavaScript"
  | "Shell"
  | "TSX"
  | "URL";

type CodeToken = {
  text: string;
  /** A `name` is what the line is about: a command, a tag or a keyword. */
  kind: "plain" | "name" | "string";
};

const QUOTED = `"[^"]*"|'[^']*'`;
const TAG = String.raw`<\/?[A-Za-z][\w.-]*`;
const FIRST_WORD = String.raw`^[\w-]+`;
const KEYWORDS = String.raw`\b(?:import|from|export|default|function|return)\b`;

const COLOURED: Record<CodeLanguage, RegExp> = {
  HTML: new RegExp(`${QUOTED}|${TAG}`, "g"),
  HTTP: new RegExp(FIRST_WORD, "g"),
  JavaScript: new RegExp(`${QUOTED}|${KEYWORDS}`, "g"),
  Shell: new RegExp(`${QUOTED}|${FIRST_WORD}`, "g"),
  TSX: new RegExp(`${QUOTED}|${TAG}|${KEYWORDS}`, "g"),
  URL: new RegExp(QUOTED, "g"),
};

/**
 * One line of a short snippet, cut where its colour changes. Not a parser: a
 * string over several lines or a comment has no colour of its own.
 */
export function splitCodeTokens(line: string, language: CodeLanguage) {
  const tokens: CodeToken[] = [];
  let end = 0;
  for (const { 0: text, index } of line.matchAll(COLOURED[language])) {
    if (index > end) {
      tokens.push({ text: line.slice(end, index), kind: "plain" });
    }
    tokens.push({ text, kind: /^["']/.test(text) ? "string" : "name" });
    end = index + text.length;
  }
  if (end < line.length) tokens.push({ text: line.slice(end), kind: "plain" });
  return tokens;
}
