import type { PictureBox as Box, PictureSize } from "@workspace/widget-core";

/** Of the window. Around anything larger too little is left to blur. */
const MAX_SHARE = 1 / 2;
/** Of the window's height. With more between them, changes are far apart. */
const MAX_GAP = 1 / 3;

type Page = {
  /** Where an element is before the changes, and where after them. */
  boxesOf: (element: Element) => Box[];
  window: PictureSize;
};

/** An element and all it is in. */
export function withParents(element: Element): Element[] {
  const { parentElement } = element;
  return parentElement ? [element, ...withParents(parentElement)] : [element];
}

function join(one: Box, other: Box): Box {
  const left = Math.min(one.left, other.left);
  const top = Math.min(one.top, other.top);
  return {
    left,
    top,
    width: Math.max(one.left + one.width, other.left + other.width) - left,
    height: Math.max(one.top + one.height, other.top + other.height) - top,
  };
}

export function around(boxes: readonly Box[]) {
  return boxes.length > 0 ? boxes.reduce(join) : null;
}

/** How far one box is from the other, along the axis that parts them most. */
function gapBetween(one: Box, other: Box) {
  const [left, right] = one.left < other.left ? [one, other] : [other, one];
  const [upper, lower] = one.top < other.top ? [one, other] : [other, one];
  return Math.max(
    right.left - (left.left + left.width),
    lower.top - (upper.top + upper.height),
  );
}

/** Makes one box of those that are at most `gap` apart. */
function joinNear(boxes: readonly Box[], gap: number): Box[] {
  for (const box of boxes) {
    const near = boxes.find(
      (other) => other !== box && gapBetween(box, other) <= gap,
    );
    if (!near) continue;
    const others = boxes.filter((other) => other !== box && other !== near);
    return joinNear([...others, join(box, near)], gap);
  }
  return [...boxes];
}

/** The component as one box, or its parts when it is most of the window. */
function boxesOfParts(changed: readonly Element[], page: Page): Box[] {
  const [first] = changed;
  const component =
    first &&
    withParents(first).find((parent) =>
      changed.every((element) => parent.contains(element)),
    );
  if (!component) return [];
  const boxes = [...new Set([component, ...changed])].flatMap(page.boxesOf);
  const whole = around(boxes);
  if (!whole) return [];
  const { width, height } = page.window;
  const share = (whole.width * whole.height) / (width * height);
  if (share <= MAX_SHARE) return [whole];
  if (changed.includes(component)) return boxes;
  return [...component.children].flatMap((part) =>
    boxesOfParts(
      changed.filter((element) => part.contains(element)),
      page,
    ),
  );
}

/**
 * What stays clear on the pictures before and after: the smallest element that
 * holds every change. When that is most of the window, only its parts that did
 * change, as one area unless they are far apart.
 */
export function clearAreas(changed: readonly Element[], page: Page): Box[] {
  return joinNear(boxesOfParts(changed, page), page.window.height * MAX_GAP);
}
