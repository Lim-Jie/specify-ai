import { createCorners, placeCorners } from "./corners.js";
import type { AreaRect } from "./area-gesture.js";

/** Room kept clear around the element. */
const PADDING = 4;

export type FocusShade = {
  elements: HTMLElement[];
  /** Keeps all but what `readBox` gives dark, until `hide`. */
  follow: (readBox: () => AreaRect | null) => void;
  hide: () => void;
};

/** The window with a hole in it, as a `clip-path`. */
export function holePath({ left, top, width, height }: AreaRect) {
  const right = left + width + PADDING;
  const bottom = top + height + PADDING;
  const hole = [
    [left - PADDING, top - PADDING],
    [right, top - PADDING],
    [right, bottom],
    [left - PADDING, bottom],
    [left - PADDING, top - PADDING],
  ]
    .map(([x = 0, y = 0]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`)
    .join(", ");
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${hole})`;
}

/**
 * Darkens the page around one element, and with `isBlurred` takes it out of
 * focus too: while the Reviewer writes about a Selection, or points at a pin.
 * Nothing on the page is touched, and presses pass through.
 */
export function createFocusShade(
  document: Document,
  { isBlurred }: { isBlurred: boolean },
  view: Window = window,
): FocusShade {
  const shade = document.createElement("div");
  shade.className = isBlurred ? "shade shade-blurred" : "shade";
  const frame = document.createElement("div");
  frame.className = "shade-frame";
  frame.append(...createCorners(document));
  shade.hidden = frame.hidden = true;
  let drawing = 0;

  function hide() {
    view.cancelAnimationFrame(drawing);
    shade.hidden = frame.hidden = true;
  }

  return {
    elements: [shade, frame],
    follow(readBox) {
      hide();
      let last = "";
      // Each frame, because the page may scroll or move under it.
      const draw = () => {
        drawing = view.requestAnimationFrame(draw);
        const box = readBox();
        shade.hidden = frame.hidden = !box;
        if (!box) return;
        const path = holePath(box);
        if (path === last) return;
        last = path;
        shade.style.clipPath = path;
        placeCorners(frame, box);
      };
      draw();
    },
    hide,
  };
}
