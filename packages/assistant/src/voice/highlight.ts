import { resolveElement } from "@fasterfixes/core";

import { isSamePage } from "../page-url.js";
import { generateSelectors } from "./selectors.js";
import { createTargetCursor, pointOn } from "./target-cursor.js";
import type { View } from "./view.js";

export type Highlight = {
  /** Points at the element in the assistant's view, and in the User's page when they look at the same one. */
  show: (element: Element, label: string) => void;
  /** Points at it in the assistant's view alone, for what the User's page lacks. */
  showInView: (element: Element, label: string) => void;
  /** The held element on the User's screen, null when it is not there. */
  userBox: () => DOMRect | null;
  clear: () => void;
  destroy: () => void;
};

type Target = {
  element: Element;
  label: string;
  /** Where to find it in the User's page. */
  match: {
    url: string;
    selectors: ReturnType<typeof generateSelectors>;
  } | null;
};

/** Without a scroll, key or press for this long, the User is only looking. */
const IDLE_AFTER_MS = 3000;

function boxOf(element: Element | null, scale: number) {
  const box = element?.isConnected ? element.getBoundingClientRect() : null;
  if (!box || box.width === 0 || box.height === 0) return null;
  return {
    left: box.left * scale,
    top: box.top * scale,
    width: box.width * scale,
    height: box.height * scale,
  };
}

function isOnScreen(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
}

/** Follows the element while either page scrolls, without touching the site. */
export function createHighlight(container: ShadowRoot, view: View): Highlight {
  const listening = new AbortController();
  const ownCursor = createTargetCursor();
  const userCursor = createTargetCursor();
  view.layer.appendChild(ownCursor.element);
  container.appendChild(userCursor.element);
  let target: Target | null = null;
  let userElement: Element | null = null;
  let matchedAt = "";
  let lastActivity = 0;

  for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) {
    window.addEventListener(
      type,
      () => {
        lastActivity = Date.now();
      },
      { capture: true, passive: true, signal: listening.signal },
    );
  }

  /** The same element in the User's page, null when they are elsewhere. */
  function matchInUserPage({ element, match }: Target) {
    matchedAt = window.location.href;
    if (view.mode === "shared_page") return element;
    if (!match || !isSamePage(match.url, matchedAt)) return null;
    return resolveElement(match.selectors.best, match.selectors.strategies);
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    // The User may have moved to or from this page since.
    if (target && window.location.href !== matchedAt) {
      userElement = matchInUserPage(target);
    }
    const label = target?.label ?? "";
    const userBox = boxOf(userElement, 1);
    userCursor.draw(
      {
        at: userBox && pointOn(userBox),
        box: userBox,
        subject: userElement,
        label,
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      },
      now,
    );
    if (!view.isSpotlight) return;
    const { scale, cursor } = view;
    const subject = target?.element ?? cursor.on;
    const box = boxOf(subject, 1);
    const at = box ? pointOn(box) : cursor.at;
    ownCursor.draw(
      {
        at: { x: at.x * scale, y: at.y * scale },
        box: boxOf(subject, scale),
        subject,
        label,
        width: window.innerWidth * scale,
        height: window.innerHeight * scale,
      },
      now,
    );
  }
  let frame = requestAnimationFrame(draw);

  function clear() {
    target = null;
    userElement = null;
  }

  return {
    show(element, label) {
      clear();
      target = {
        element,
        label,
        match: {
          url: view.info.url,
          selectors: generateSelectors(element),
        },
      };
      userElement = matchInUserPage(target);
      const isIdle = Date.now() - lastActivity > IDLE_AFTER_MS;
      if (userElement && isIdle && !isOnScreen(userElement)) {
        userElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    showInView(element, label) {
      clear();
      target = { element, label, match: null };
    },
    userBox() {
      if (!userElement?.isConnected || !isOnScreen(userElement)) return null;
      return userElement.getBoundingClientRect();
    },
    clear,
    destroy() {
      cancelAnimationFrame(frame);
      listening.abort();
      ownCursor.element.remove();
      userCursor.element.remove();
    },
  };
}
