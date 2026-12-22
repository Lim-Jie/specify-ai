import { createElement } from "../dom.js";
import { findScroller } from "./scrolling.js";

/** A page that renders late may begin to scroll somewhere else. */
const LOOK_AGAIN_MS = 500;

/** The link a press at this point of the page would land on. */
export function linkUnder(page: Document, x: number, y: number) {
  return page.elementFromPoint(x, y)?.closest("a[href]") ?? null;
}

type ViewScrollInput = {
  /** Null while no page is in. */
  page: () => Document | null;
  /** What moves up at the very end of the page. */
  moved: HTMLElement[];
  /** What the bar over the view takes of the window. */
  covered: number;
  /** How much of the view, from its top, shows this element uncovered. */
  roomFor: (element: Element) => number;
  /** A link of the copy was pressed. */
  onLink: (link: Element) => void;
};

/**
 * Lets the User scroll the assistant's copy without touching it, so nothing on
 * it is pressed, focused or hovered, which would also end up in the pictures.
 * An empty box over the copy scrolls the way the device does, and both follow
 * each other. Of what lies under it only a link takes a press.
 */
export function createViewScroll({
  page,
  moved,
  covered,
  roomFor,
  onLink,
}: ViewScrollInput) {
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
    const height = `${most + covered + element.clientHeight}px`;
    if (spacer.style.height !== height) spacer.style.height = height;
    if (Math.abs(copy.scrollTop - at) < 1) return;
    at = copy.scrollTop;
    element.scrollTop = at;
  }

  element.addEventListener("scroll", () => {
    const top = element.scrollTop;
    const wanted = Math.min(top, most);
    if (scroller && Math.abs(wanted - at) >= 1) {
      scroller.scrollTo({ top: wanted, behavior: "instant" });
      at = scroller.scrollTop;
    }
    // The bar pushes the copy down, so its last lines need a little more.
    const rest = Math.max(0, top - most);
    for (const part of moved) part.style.translate = `0 ${-rest}px`;
  });

  function linkAt({ clientX, clientY }: MouseEvent) {
    const current = page();
    const box = moved[0]?.getBoundingClientRect();
    if (!current || !box) return null;
    return linkUnder(current, clientX - box.left, clientY - box.top);
  }

  element.addEventListener("click", (event) => {
    const link = linkAt(event);
    if (link) onLink(link);
  });
  element.addEventListener("pointermove", (event) => {
    element.style.cursor = linkAt(event) ? "pointer" : "";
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
