import type { PictureBox as Box } from "@workspace/widget-core";

import { withParents } from "./clear-areas.js";
import { styleOf } from "./element-text.js";
import { isInTopLayer } from "./page-copy.js";
import { bringIntoBox } from "./scrolling.js";

type Sides = { left: number; top: number; right: number; bottom: number };

/**
 * The boxes an element is cut off by, the innermost first, and whether it stays
 * where it is in the window when the page is scrolled.
 */
function boxesAround(element: Element) {
  const { body, documentElement } = element.ownerDocument;
  const boxes: Element[] = [];
  let { position } = styleOf(element);
  let at = element;
  while (position !== "fixed" && !isInTopLayer(at)) {
    const box = at.parentElement;
    if (!box || box === body || box === documentElement) {
      return { boxes, isOnWindow: false };
    }
    at = box;
    const looks = styleOf(box);
    // It is laid out by a box further out, and only that one can hold it back.
    if (position === "absolute" && looks.position === "static") continue;
    if (/auto|scroll|hidden|clip/.test(looks.overflow)) boxes.push(box);
    position = looks.position;
  }
  return { boxes, isOnWindow: true };
}

export function isOnWindow(element: Element) {
  return boxesAround(element).isOnWindow;
}

/** The part of these boxes that both have, as sides. Null for none. */
function overlap(one: Sides, other: Sides): Sides | null {
  const left = Math.max(one.left, other.left);
  const top = Math.max(one.top, other.top);
  const right = Math.min(one.right, other.right);
  const bottom = Math.min(one.bottom, other.bottom);
  return left < right && top < bottom ? { left, top, right, bottom } : null;
}

function cutOff(element: Element, boxes: readonly Element[]) {
  if (!element.isConnected) return null;
  const own = element.getBoundingClientRect();
  return boxes.reduce<Sides | null>(
    (part, box) => part && overlap(part, box.getBoundingClientRect()),
    // Null for one without a size.
    overlap(own, own),
  );
}

function toBox({ left, top, right, bottom }: Sides): Box {
  return { left, top, width: right - left, height: bottom - top };
}

/** What can be seen of an element in the window, or by scrolling only that. */
export function visibleBox(element: Element): Box | null {
  const part = cutOff(element, boxesAround(element).boxes);
  return part && toBox(part);
}

/** What is left of a box inside another. Null for nothing. */
export function clipTo(box: Box, frame: Box): Box | null {
  const sides = ({ left, top, width, height }: Box) => ({
    left,
    top,
    right: left + width,
    bottom: top + height,
  });
  const part = overlap(sides(box), sides(frame));
  return part && toBox(part);
}

function join(parts: readonly Sides[]): Sides | null {
  if (parts.length === 0) return null;
  return {
    left: Math.min(...parts.map(({ left }) => left)),
    top: Math.min(...parts.map(({ top }) => top)),
    right: Math.max(...parts.map(({ right }) => right)),
    bottom: Math.max(...parts.map(({ bottom }) => bottom)),
  };
}

/**
 * Scrolls every box around these elements, but not the page, until it shows
 * them, along with `subject` when there is room for that too.
 */
export function bringIntoPanels(
  elements: readonly Element[],
  subject: Element | null,
) {
  const all = subject ? [...elements, subject] : [...elements];
  const around = new Map(all.map((one) => [one, boxesAround(one).boxes]));
  const depthOf = (box: Element) => withParents(box).length;
  const panels = [...new Set(elements.flatMap((one) => around.get(one) ?? []))];
  // From the inside out, as each one moves what is in it.
  panels.sort((one, other) => depthOf(other) - depthOf(one));
  for (const panel of panels) {
    const partsOf = (ones: readonly Element[]) =>
      ones.flatMap((one) => {
        const boxes = around.get(one) ?? [];
        const at = boxes.indexOf(panel);
        return at < 0 ? [] : (cutOff(one, boxes.slice(0, at)) ?? []);
      });
    const own = join(partsOf(elements));
    const both = join(partsOf(all));
    if (!own || !both) continue;
    const isRoomy =
      both.bottom - both.top <= panel.clientHeight &&
      both.right - both.left <= panel.clientWidth;
    bringIntoBox(panel, isRoomy ? both : own);
  }
}
