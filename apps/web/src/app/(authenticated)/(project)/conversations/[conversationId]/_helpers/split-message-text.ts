export type MessagePart =
  | { kind: "text" | "code" | "codeBlock"; text: string }
  | { kind: "link"; text: string; href: string };

// Code first, so an address inside it stays code. A block stands on lines of its
// own, so it takes the line break after it. `\p{C}` ends an address at invisible
// characters, which can make it read as another one.
const SPECIAL =
  /```(?:[\w+#.-]*\r?\n)?(?<block>[\s\S]+?)```(?:\r?\n)?|`(?<code>[^`\n]+)`|\bhttps?:\/\/[^\s<>"`\p{C}]+/giu;

const SENTENCE_END = /[.,;:!?'*_~…。，、；：！？]/;
const BRACKETS = [
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
] as const;

/**
 * Cuts what someone said into plain text, code and web addresses. The text can
 * come from anyone, so nothing in it is ever read as HTML, and a link always
 * shows the address it opens.
 */
export function splitMessageText(text: string): MessagePart[] {
  const parts: MessagePart[] = [];
  let end = 0;
  for (const match of text.matchAll(SPECIAL)) {
    const part = readPart(match);
    if (!part) continue;
    if (match.index > end) {
      parts.push({ kind: "text", text: text.slice(end, match.index) });
    }
    parts.push(part);
    end = match.index + (part.kind === "link" ? part.text : match[0]).length;
  }
  if (end < text.length) parts.push({ kind: "text", text: text.slice(end) });
  return parts;
}

function readPart(match: RegExpExecArray): MessagePart | null {
  const { block, code } = match.groups ?? {};
  if (block !== undefined) {
    return { kind: "codeBlock", text: block.replace(/\r?\n$/, "") };
  }
  if (code !== undefined) return { kind: "code", text: code };

  const address = trimAddress(match[0]);
  if (!URL.canParse(address)) return null;
  const { href, username, password } = new URL(address);
  // `https://bank.test@evil.test` opens evil.test.
  if (username || password) return null;
  return { kind: "link", text: address, href };
}

/** Without the punctuation of the sentence around it. */
function trimAddress(address: string): string {
  // Counted once: a hostile text can hold thousands of brackets.
  const unopened = new Map<string, number>(
    BRACKETS.map(([open, close]) => [
      close,
      address.split(close).length - address.split(open).length,
    ]),
  );
  let end = address.length;
  for (; end > 0; end -= 1) {
    const last = address.charAt(end - 1);
    const spare = unopened.get(last) ?? 0;
    if (spare > 0) unopened.set(last, spare - 1);
    else if (!SENTENCE_END.test(last)) break;
  }
  return address.slice(0, end);
}
