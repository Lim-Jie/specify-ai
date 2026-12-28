/**
 * The element that scrolls the page: the document, or in an application shell
 * the largest box that scrolls inside a document that does not.
 */
export function findScroller(page: Document): Element {
  const root = page.scrollingElement ?? page.documentElement;
  if (root.scrollHeight > root.clientHeight + 1) return root;
  const view = page.defaultView;
  if (!view) return root;

  let largest: Element | null = null;
  let largestArea = 0;
  for (const element of page.body.querySelectorAll("*")) {
    if (element.scrollHeight <= element.clientHeight + 1) continue;
    const area = element.clientWidth * element.clientHeight;
    // Smaller than a third of the window, it is a list or a menu.
    if (
      area <= largestArea ||
      area < (view.innerWidth * view.innerHeight) / 3
    ) {
      continue;
    }
    if (!/auto|scroll/.test(view.getComputedStyle(element).overflowY)) continue;
    largest = element;
    largestArea = area;
  }
  return largest ?? root;
}

export function isAtBottom(scroller: Element) {
  return (
    scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
  );
}

/** Closer than this share of the window to an edge, a sticky header may cover it. */
const EDGE_SHARE = 0.15;

function isPinned(element: Element, view: Window) {
  for (let box: Element | null = element; box; box = box.parentElement) {
    if (/fixed|sticky/.test(view.getComputedStyle(box).position)) return true;
  }
  return false;
}

/** How far to scroll an area of `size` to centre the element, or show its start when it is taller. */
function offsetToCentre(start: number, length: number, size: number) {
  return length > size ? start : start + length / 2 - size / 2;
}

type Sides = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/**
 * Scrolls a box, if it can be, until it shows all of this or the start of it.
 * The sides are those of something in it, as they are in the window.
 */
export function bringIntoBox(box: Element, at: Sides) {
  const view = box.ownerDocument.defaultView;
  if (!view) return;
  const { overflowX, overflowY } = view.getComputedStyle(box);
  const area = box.getBoundingClientRect();
  if (
    /auto|scroll/.test(overflowY) &&
    (at.top < area.top || at.bottom > area.bottom)
  ) {
    const top = offsetToCentre(
      at.top - area.top,
      at.bottom - at.top,
      box.clientHeight,
    );
    box.scrollBy({ top, behavior: "instant" });
  }
  if (
    /auto|scroll/.test(overflowX) &&
    (at.left < area.left || at.right > area.right)
  ) {
    const left = offsetToCentre(
      at.left - area.left,
      at.right - at.left,
      box.clientWidth,
    );
    box.scrollBy({ left, behavior: "instant" });
  }
}

/**
 * Remembers how far all that is around these elements is scrolled. A box gives
 * up some of that as soon as there is less in it, and would stay there.
 */
export function holdScroll(elements: readonly Element[]) {
  const places = new Map<Element, ScrollToOptions>();
  for (const element of elements) {
    let box: Element | null = element;
    for (; box && !places.has(box); box = box.parentElement) {
      const { scrollTop: top, scrollLeft: left } = box;
      places.set(box, { top, left, behavior: "instant" });
    }
  }
  return () => {
    for (const [box, place] of places) {
      if (box.scrollTop === place.top && box.scrollLeft === place.left) {
        continue;
      }
      box.scrollTo(place);
    }
  };
}

/**
 * Centres the element in the top `room` of its window, which nothing covers,
 * unless it is well in there already.
 * `scrollIntoView` would go on to scroll what is around the frame as well,
 * which is the User's page.
 */
export function bringToCentre(element: Element, room = Infinity) {
  const page = element.ownerDocument;
  const view = page.defaultView;
  if (!view) return;
  const height = Math.min(room, view.innerHeight);

  const root = page.scrollingElement ?? page.documentElement;
  for (
    let box = element.parentElement;
    box && box !== root && box !== page.body;
    box = box.parentElement
  ) {
    bringIntoBox(box, element.getBoundingClientRect());
  }

  const { top, bottom, height: length } = element.getBoundingClientRect();
  const edge = isPinned(element, view) ? 0 : height * EDGE_SHARE;
  if (top >= edge && bottom <= height - edge) return;
  view.scrollBy({
    top: offsetToCentre(top, length, height),
    behavior: "instant",
  });
}
