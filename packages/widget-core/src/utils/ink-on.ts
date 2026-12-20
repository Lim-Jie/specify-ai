const WHITE = "#ffffff";
const DARK = "#18181b";
/** What WCAG asks of an icon, or of large text. */
const LEAST_CONTRAST = 3;

/** Null for a color that is not written as `#rgb` or `#rrggbb`. */
function luminanceOf(color: string) {
  const [, short, long] =
    /^#(?:([\da-f]{3})|([\da-f]{6}))$/i.exec(color.trim()) ?? [];
  const digits = long ?? short?.replace(/./g, "$&$&");
  if (!digits) return null;
  const linear = (start: number) => {
    const share = parseInt(digits.slice(start, start + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(0) + 0.7152 * linear(2) + 0.0722 * linear(4);
}

/** The color of text and icons on `color`: white, unless that is too light for it. */
export function inkOn(color: string) {
  const luminance = luminanceOf(color);
  if (luminance === null) return WHITE;
  return 1.05 / (luminance + 0.05) < LEAST_CONTRAST ? DARK : WHITE;
}
