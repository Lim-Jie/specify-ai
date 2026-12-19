import { createButton, createElement, createIcon } from "../dom.js";
import { findInUserPage } from "./page-spot.js";
import type { PageSpot } from "./page-spot.js";

const MARGIN = 12;
const GAP = 8;
/** Taller than this, an element has room for the button inside. */
const ROOMY = 140;
/** A page that renders late may bring the element in a moment later. */
const LOOK_AGAIN_MS = 500;

type Box = Pick<DOMRect, "left" | "top" | "width" | "height">;
type Size = { width: number; height: number };

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), Math.max(least, most));

/** At the element while any of it is in the window, null otherwise. */
export function placeAtElement(box: Box, button: Size, frame: Size) {
  const bottom = box.top + box.height;
  const right = box.left + box.width;
  if (bottom <= 0 || right <= 0) return null;
  if (box.top >= frame.height || box.left >= frame.width) return null;
  const above = box.top - button.height - GAP;
  const below = bottom + GAP;
  const beside = above >= MARGIN ? above : below;
  return {
    left: clamp(
      box.left + (box.width - button.width) / 2,
      MARGIN,
      frame.width - button.width - MARGIN,
    ),
    top: clamp(
      box.height > ROOMY ? box.top + MARGIN : beside,
      MARGIN,
      frame.height - button.height - MARGIN,
    ),
  };
}

type Place = NonNullable<ReturnType<typeof placeAtElement>>;

const isUnder = (cover: DOMRect, place: Place, button: Size) =>
  place.left < cover.right &&
  place.left + button.width > cover.left &&
  place.top < cover.bottom &&
  place.top + button.height > cover.top;

type SpectateButtonInput = {
  /** What stands over the page, and would hide the button. */
  covers: HTMLElement[];
  onPress: () => void;
};

/**
 * Brings the User back to a live edit. It stands on their own page, at the
 * element being edited, or beside the main button when that is not in sight.
 */
export function createSpectateButton({ covers, onPress }: SpectateButtonInput) {
  const element = createButton({ className: "spectate" }, onPress, [
    createIcon("spectate", 18),
    createElement("span", { text: "Spectate" }),
  ]);
  element.hidden = true;
  let spot: PageSpot | null = null;
  let subject: Element | null = null;
  let lookedAt = "";
  let lookAgainAt = 0;
  let frame = 0;

  function findSubject(now: number) {
    if (!spot) return null;
    const { href } = window.location;
    if (subject?.isConnected && href === lookedAt) return subject;
    if (href === lookedAt && now < lookAgainAt) return null;
    lookedAt = href;
    lookAgainAt = now + LOOK_AGAIN_MS;
    subject = findInUserPage(spot);
    return subject;
  }

  function placeNow(now: number) {
    const box = findSubject(now)?.getBoundingClientRect();
    if (!box?.width || !box.height) return null;
    const button = {
      width: element.offsetWidth,
      height: element.offsetHeight,
    };
    const { clientWidth, clientHeight } = document.documentElement;
    const frame = { width: clientWidth, height: clientHeight };
    const place = placeAtElement(box, button, frame);
    if (!place) return null;
    const isHidden = covers.some((cover) =>
      isUnder(cover.getBoundingClientRect(), place, button),
    );
    return isHidden ? null : place;
  }

  function follow(now: number) {
    frame = requestAnimationFrame(follow);
    const place = placeNow(now);
    element.toggleAttribute("data-placed", place !== null);
    element.style.transform = place
      ? `translate(${Math.round(place.left)}px, ${Math.round(place.top)}px)`
      : "";
  }

  function hide() {
    cancelAnimationFrame(frame);
    element.hidden = true;
  }

  return {
    element,
    show(next: PageSpot | null) {
      if (next !== spot) {
        spot = next;
        subject = null;
        lookedAt = "";
      }
      if (!element.hidden) return;
      element.hidden = false;
      frame = requestAnimationFrame(follow);
    },
    hide,
    /** The element being edited in the User's window, for what must not hide it. */
    subjectBox: () =>
      subject?.isConnected ? subject.getBoundingClientRect() : null,
    destroy() {
      hide();
      element.remove();
    },
  };
}
