const HIDDEN_CONTENT = /<(style|script)\b[\s\S]*?(?:<\/\1>|$)/gi;
// Quoted values are matched as a whole: `>` stands unescaped in them. The last
// tag can be cut off, where the stored HTML hit its limit.
const TAG = /<\/?[a-z!](?:"[^"]*(?:"|$)|'[^']*(?:'|$)|[^'">])*(?:>|$)/gi;
const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&nbsp;": " ",
  "&amp;": "&",
};

/** The words of a piece of HTML on one line, for a person to read. */
export function readHtmlText(html: string): string {
  return html
    .replace(HIDDEN_CONTENT, " ")
    .replace(TAG, " ")
    .replace(
      /&(?:lt|gt|quot|nbsp|amp);/g,
      (entity) => ENTITIES[entity] ?? entity,
    )
    .replace(/\s+/g, " ")
    .trim();
}
