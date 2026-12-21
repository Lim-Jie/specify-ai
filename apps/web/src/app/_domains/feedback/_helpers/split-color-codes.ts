import { isCssColor } from "./is-css-color";

export type TextPart = { text: string; isColor: boolean };

// Longest first, or `#aabbcc` would match as `#aabb`.
const COLOR_CODE =
  /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()\n]{3,60}\)/gi;

/**
 * Cuts a text into plain parts and colour codes. Colour words are left alone:
 * "make it red" is a request, not a code.
 */
export function splitColorCodes(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(COLOR_CODE)) {
    const [code] = match;
    if (!isColorCode(code, text[match.index - 1])) continue;
    if (match.index > end) {
      parts.push({ text: text.slice(end, match.index), isColor: false });
    }
    parts.push({ text: code, isColor: true });
    end = match.index + code.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), isColor: false });
  return parts;
}

function isColorCode(code: string, before: string | undefined): boolean {
  if (!isCssColor(code)) return false;
  if (!code.startsWith("#")) return true;
  // The end of an address, as in `/page#add`, or of an HTML entity.
  if (before !== undefined && /[\w/&]/.test(before)) return false;
  // "#123" and "#1024" are far more often a number than a colour. "#000" and
  // "#333" are not.
  const digits = code.slice(1);
  const isShortNumber = digits.length <= 4 && /^\d+$/.test(digits);
  return !isShortNumber || new Set(digits).size === 1;
}
