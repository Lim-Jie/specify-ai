import { createElement } from "../dom.js";
import { findScroller } from "./scrolling.js";
import { pressedPart } from "./user-press.js";

/** A page that renders late may begin to scroll somewhere else. */
const LOOK_AGAIN_MS = 500;

type ViewScrollInput = {
  /** Null while no page is in. */
  page: () => Document | null;
  /** How much of the view, from its top, shows this element uncovered. */
  roomFor: (element: Element) => number;
  /** A part of the copy was pressed that is there to be pressed. */
  onPress: (element: Element) => void;
};

/**
 * Lets the User scroll the assistant's copy without touching it, for as long
 * as it has to stay as it is: nothing on it is pressed, focused or hovered,
 * which would also end up in the pictures. An empty box over the copy scrolls
 * the way the device does, and both follow each other. While it is `inert`,
 * the User reaches the copy itself, and the box only goes along.
 */
export function createViewScroll({ page, roomFor, onPress }: ViewScrollInput) {
  const spacer = createElement("div");
  const element = createElement(
    "div",
    {
      className: "view-scroll",
      attributes: {
        role: "region",
        "aria-label": "The assistant's page",
        tabindex: "0",
      },
    },
    [spacer],
  );
  let scroller: Element | null = null;
  let lookAgainAt = 0;
  /** Where the copy was when the two last agreed. */
  let at = 0;
  let most = 0;
  let frame = 0;

  function find(now: number) {
    const current = page();
    if (!current) return null;
    const isKnown = scroller?.ownerDocument === current && scroller.isConnected;
    if (!isKnown || now > lookAgainAt) {
      scroller = findScroller(current);
      lookAgainAt = now + LOOK_AGAIN_MS;
    }
    return scroller;
  }

  function follow(now: number) {
    frame = requestAnimationFrame(follow);
    const copy = find(now);
    if (!copy) return;
    most = copy.scrollHeight - copy.clientHeight;
    const height = `${most + element.clientHeight}px`;
    if (spacer.style.height !== height) spacer.style.height = height;
    if (Math.abs(copy.scrollTop - at) < 1) return;
    at = copy.scrollTop;
    element.scrollTop = at;
  }

  element.addEventListener("scroll", () => {
    const wanted = Math.min(element.scrollTop, most);
    if (!scroller || Math.abs(wanted - at) < 1) return;
    scroller.scrollTo({ top: wanted, behavior: "instant" });
    at = scroller.scrollTop;
  });

  function partAt({ clientX, clientY }: MouseEvent) {
    const { left, top } = element.getBoundingClientRect();
    const under = page()?.elementFromPoint(clientX - left, clientY - top);
    return under ? pressedPart(under) : null;
  }

  element.addEventListener("click", (event) => {
    const part = partAt(event);
    if (part) onPress(part);
  });
  element.addEventListener("pointermove", (event) => {
    element.style.cursor = partAt(event) ? "pointer" : "";
  });

  return {
    element,
    start() {
      cancelAnimationFrame(frame);
      at = Number.NaN;
      frame = requestAnimationFrame(follow);
    },
    stop() {
      cancelAnimationFrame(frame);
    },
    scrollBy(distance: number) {
      element.scrollBy({ top: distance, behavior: "instant" });
    },
    /** Centres an element of the copy again. */
    goTo(target: Element) {
      const { top, height } = target.getBoundingClientRect();
      const room = roomFor(target);
      const isCalm = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      element.scrollTo({
        top: element.scrollTop + top - Math.max(0, (room - height) / 2),
        behavior: isCalm ? "instant" : "smooth",
      });
    },
  };
}
