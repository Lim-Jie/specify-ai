const RGB = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/;
// How a browser gives a colour beyond rgb(), such as the oklch() of Tailwind v4.
const OTHER_SPACE = /^(?:oklab|oklch|lab|lch|color)\(/;

function hexOf(channels: number[]) {
  const digits = channels.map((part) =>
    Math.round(part).toString(16).padStart(2, "0"),
  );
  return `#${digits.join("").toUpperCase()}`;
}

/** Painted on a pixel, which the browser turns into sRGB. */
function paintedHex(value: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  // Kept off the graphics card, which is slow to give a pixel back.
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  // A value the canvas refused would leave the last one: this paints nothing.
  context.fillStyle = "rgba(0, 0, 0, 0)";
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(
    0,
    0,
    1,
    1,
  ).data;
  return alpha < 255 ? null : hexOf([red, green, blue]);
}

/** `#rrggbb` for a solid computed colour, null for anything else. */
export function toHex(value: string) {
  if (OTHER_SPACE.test(value)) return paintedHex(value);
  const [, red, green, blue, alpha] = RGB.exec(value) ?? [];
  if (!red || !green || !blue || (alpha && Number(alpha) < 1)) return null;
  return hexOf([red, green, blue].map(Number));
}
