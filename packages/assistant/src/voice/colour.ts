const RGB = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/;

/** `#rrggbb` for a solid computed colour, null for anything else. */
export function toHex(value: string) {
  const [, red, green, blue, alpha] = RGB.exec(value) ?? [];
  if (!red || !green || !blue || (alpha && Number(alpha) < 1)) return null;
  const digits = [red, green, blue].map((part) =>
    Math.round(Number(part)).toString(16).padStart(2, "0"),
  );
  return `#${digits.join("").toUpperCase()}`;
}
