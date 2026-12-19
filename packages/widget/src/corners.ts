import type { AreaRect } from "./area-gesture.js";

/** What a corner takes beside its element, and two pixels of the page. */
const CORNER_ROOM = 11;

/**
 * Black over what is light and white over what is dark, pixel by pixel, so it
 * also works over a photo. The blur keeps one letter from turning it around.
 */
export const CONTRAST_FILTER =
  "blur(3px) grayscale(1) invert(1) contrast(1000)";

/** Four corners for what is outlined, laid around it by the stylesheet. */
export function createCorners(document: Document) {
  return Array.from({ length: 4 }, () => {
    const corner = document.createElement("span");
    corner.className = "corner";
    return corner;
  });
}

function fitSide(start: number, size: number, most: number) {
  const from = Math.max(start, CORNER_ROOM);
  const to = Math.min(start + size, most - CORNER_ROOM);
  // Out of the window altogether: it stays out.
  return from < to ? { start: from, size: to - from } : { start, size };
}

/** The part of a box its corners can stand around without leaving the window. */
export function fitCorners(
  { left, top, width, height }: AreaRect,
  view: { width: number; height: number },
): AreaRect {
  const across = fitSide(left, width, view.width);
  const down = fitSide(top, height, view.height);
  return {
    left: across.start,
    top: down.start,
    width: across.size,
    height: down.size,
  };
}

/** Puts the four corners of `frame` around a box of the window. */
export function placeCorners(frame: HTMLElement, box: AreaRect) {
  // Without the scrollbar, unlike the window's own size.
  const { clientWidth, clientHeight } = frame.ownerDocument.documentElement;
  const { left, top, width, height } = fitCorners(box, {
    width: clientWidth,
    height: clientHeight,
  });
  Object.assign(frame.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
  });
}
