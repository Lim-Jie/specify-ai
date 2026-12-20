import { createButton, createElement, createIcon } from "../dom.js";
import { SPECTATOR_BAR } from "../layout.js";
import { findInUserPage, spotOf } from "./page-spot.js";
import type { PageSpot } from "./page-spot.js";
import { createTargetCursor, pointOn } from "./target-cursor.js";
import type { View } from "./view.js";

export type Highlight = {
  /** Points at the element in the assistant's view, and in the User's page when they look at the same one. */
  show: (element: Element, label: string) => void;
  /** Points at it in the assistant's view alone, for what the User's page lacks. */
  showInView: (element: Element, label: string) => void;
  /** Scrolls the assistant's view back to the held element. */
  goBack: () => void;
  clear: () => void;
  destroy: () => void;
};

type Target = {
  element: Element;
  label: string;
  /** Where to find it in the User's page. */
  spot: PageSpot | null;
};

/** With less of it in sight, an element counts as scrolled away. */
const IN_SIGHT = 24;
/** Without a scroll, key or press for this long, the User is only looking. */
const IDLE_AFTER_MS = 3000;

function boxOf(element: Element | null) {
  const box = element?.isConnected ? element.getBoundingClientRect() : null;
  return box && box.width > 0 && box.height > 0 ? box : null;
}

function isOnScreen(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
}

/** Which way it is, null while it is in sight. */
function directionTo({ top, bottom }: DOMRect, height: number) {
  if (bottom < IN_SIGHT) return "up";
  return top > height - IN_SIGHT ? "down" : null;
}

/** Follows the element while either page scrolls, without touching the site. */
export function createHighlight(container: ShadowRoot, view: View): Highlight {
  const listening = new AbortController();
  const ownCursor = createTargetCursor();
  const userCursor = createTargetCursor();
  // As on a map: for a User who looks around, the way back to the change.
  const wayBack = createButton({ className: "way-back" }, goBack, [
    createIcon("send", 16),
    createElement("span", { text: "Back to the change" }),
  ]);
  wayBack.hidden = true;
  view.layer.append(ownCursor.element);
  view.stage.append(wayBack);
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
  function matchInUserPage({ element, spot }: Target) {
    matchedAt = window.location.href;
    if (view.mode === "shared_page") return element;
    return spot && findInUserPage(spot);
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    // The User may have moved to or from this page since.
    if (target && window.location.href !== matchedAt) {
      userElement = matchInUserPage(target);
    }
    const label = target?.label ?? "";
    const userBox = boxOf(userElement);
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
    if (!view.isSpectating) return;
    const { cursor } = view;
    const subject = target?.element ?? cursor.on;
    const box = boxOf(subject);
    const height = window.innerHeight - SPECTATOR_BAR;
    const direction = target && box ? directionTo(box, height) : null;
    wayBack.hidden = direction === null;
    if (direction) wayBack.dataset.direction = direction;
    ownCursor.draw(
      {
        at: box ? pointOn(box) : cursor.at,
        box,
        subject,
        label,
        width: window.innerWidth,
        height,
      },
      now,
    );
  }
  let frame = requestAnimationFrame(draw);

  function goBack() {
    if (target) view.goTo(target.element);
  }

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
        spot: spotOf(element, view.info.url),
      };
      userElement = matchInUserPage(target);
      const isIdle = Date.now() - lastActivity > IDLE_AFTER_MS;
      if (userElement && isIdle && !isOnScreen(userElement)) {
        userElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    showInView(element, label) {
      clear();
      target = { element, label, spot: null };
    },
    goBack,
    clear,
    destroy() {
      cancelAnimationFrame(frame);
      listening.abort();
      ownCursor.element.remove();
      wayBack.remove();
      userCursor.element.remove();
    },
  };
}
