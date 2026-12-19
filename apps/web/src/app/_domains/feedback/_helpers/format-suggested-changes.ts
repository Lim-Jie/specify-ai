import {
  getSuggestedChangeName,
  type SuggestedChange,
} from "./suggested-changes";

/** Said wherever a Suggestion is shown, so nobody takes it for a patch. */
export const SUGGESTION_NOTICE =
  "A recommendation tried on a copy of the page, not finished code.";

/**
 * The changes that fit a limit, whole ones only: a value cut short would no
 * longer be exact.
 */
export function fitSuggestedChanges(
  changes: SuggestedChange[],
  maxCharacters: number,
  measure: (change: SuggestedChange) => number,
): { kept: SuggestedChange[]; leftOutCount: number } {
  let used = 0;
  let count = 0;
  for (const change of changes) {
    used += measure(change);
    if (used > maxCharacters) break;
    count += 1;
  }
  return {
    kept: changes.slice(0, count),
    leftOutCount: changes.length - count,
  };
}

/** The line that stands for the changes left out, or null when none was. */
export function formatSuggestedChangesLeftOut(
  leftOutCount: number,
  where: string,
): string | null {
  if (leftOutCount === 0) return null;
  return `${leftOutCount} more ${leftOutCount === 1 ? "change is" : "changes are"} ${where}.`;
}

/**
 * One bullet per change with its exact values. The label, the selector, the
 * values and the HTML come from the visited page, so each one stays inside a
 * code span or a code block, where Markdown and HTML have no effect.
 */
export function formatSuggestedChangeLines(
  changes: SuggestedChange[],
  { maxCharacters, leftOut }: { maxCharacters: number; leftOut: string },
): string[] {
  const { kept, leftOutCount } = fitSuggestedChanges(
    changes,
    maxCharacters,
    (change) => formatSuggestedChange(change).length,
  );
  const note = formatSuggestedChangesLeftOut(leftOutCount, leftOut);
  return [...kept.map(formatSuggestedChange), ...(note ? ["", note] : [])];
}

function formatSuggestedChange(change: SuggestedChange): string {
  const target = `- ${codeSpan(change.label)} (${codeSpan(change.selector)})`;
  if (change.kind === "add") {
    return `${target}: new element\n${indentedCodeBlock(change.after, "html")}`;
  }
  const name = getSuggestedChangeName(change);
  const what = change.kind === "style" ? codeSpan(name) : name.toLowerCase();
  return `${target}: ${what} from ${change.before === null ? "nothing" : codeSpan(change.before)} to ${codeSpan(change.after)}`;
}

// CommonMark closes a code span on a run of backticks as long as its opening
// one, so the delimiter is one longer than any run inside.
function backticks(value: string, atLeast: number): string {
  const runs = value.match(/`+/g) ?? [];
  const longest = Math.max(0, ...runs.map((run) => run.length));
  return "`".repeat(Math.max(atLeast, longest + 1));
}

function codeSpan(value: string): string {
  // A blank line would end the span, and Markdown also breaks on a lone \r.
  const line = value.replace(/\s*[\r\n]\s*/g, " ").trim();
  if (line === "") return "(empty)";
  const fence = backticks(line, 1);
  const pad = line.startsWith("`") || line.endsWith("`") ? " " : "";
  return `${fence}${pad}${line}${pad}${fence}`;
}

// Indented by two spaces, so the block belongs to its bullet.
function indentedCodeBlock(value: string, language: string): string {
  const fence = backticks(value, 3);
  return [`${fence}${language}`, ...value.split(/\r\n|\r|\n/), fence]
    .map((line) => `  ${line}`)
    .join("\n");
}
