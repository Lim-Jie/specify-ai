import { createButton } from "../dom.js";
import { addPath, createSvg } from "../menu-art.js";

const DOTS = {
  close: "M7 7l10 10M17 7L7 17",
  minimise: "M5.5 12h13",
  expand: "M12 5.5v13M5.5 12h13",
} as const;

/** One of the three round buttons in the corner of a window. */
export function createWindowDot(
  kind: keyof typeof DOTS,
  label: string,
  onClick: () => void,
) {
  const sign = createSvg("window-sign", 12);
  addPath(sign, "", DOTS[kind]);
  return createButton(
    {
      className: `window-dot ${kind}`,
      attributes: { "aria-label": label, title: label },
    },
    onClick,
    [sign],
  );
}
