const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const COLOR_FUNCTION =
  /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([\w\s.,%/+-]+\)$/i;
const COLOR_NAME = /^[a-z]{3,20}$/i;

// Words a colour property accepts that name no colour of their own.
const KEYWORDS = new Set([
  "auto",
  "currentcolor",
  "inherit",
  "initial",
  "none",
  "revert",
  "unset",
]);

/**
 * Whether a value is one plain colour, safe to paint a swatch with. The value
 * comes from a visited page, so anything that could load a file or carry a
 * second declaration is refused.
 */
export function isCssColor(value: string): boolean {
  const color = value.trim();
  return (
    HEX_COLOR.test(color) ||
    COLOR_FUNCTION.test(color) ||
    (COLOR_NAME.test(color) && !KEYWORDS.has(color.toLowerCase()))
  );
}
