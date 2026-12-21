import type {
  PictureBox as Box,
  PictureSize as Size,
} from "@workspace/widget-core";

import { createElement, createPointerArrow } from "../dom.js";

export type Point = { x: number; y: number };

type Goal = {
  /** Where the arrow goes, null to leave. */
  at: Point | null;
  /** What it takes hold of there, null for the arrow alone. */
  box: Box | null;
  /** Whose box that is: one that moves with its page is not caught up with. */
  subject: Element | null;
  /** "" for none. */
  label: string;
} & Size;

export type Pointer = {
  element: HTMLElement;
  /** To be called on every animation frame, with the window it is drawn in. */
  draw: (goal: Goal, now: number) => void;
};

/** What the arrow takes of the room under an element. */
export const ARROW_ROOM = 14;
/** How far inside a low element the tip rests, for the rest to fit that room. */
const TIP_INSIDE = 10;
const TALL = 120;

/** Where the arrow comes from the first time, seen from where it goes. */
const ENTRANCE: Point = { x: 88, y: 64 };
/** How hard the goal pulls: half a second for most of a window. */
const PULL_PER_SECOND = 14;
const ARRIVED_PX = 6;
const LONGEST_STEP_MS = 50;
const FADE_MS = 160;
const CLOSE_MS = 200;
const RELEASE_MS = 120;

/** Between the element and its outline, once settled and before that. */
const OUTLINE_GAP = 4;
const OUTLINE_START = 14;
/** Keeps the outline and its halo off the edge of the window. */
const WINDOW_EDGE = 6;
/** The label's height is set in the stylesheet as well. */
const LABEL_HEIGHT = 22;
const LABEL_GAP = 8;
const LABEL_ROOM = OUTLINE_GAP + LABEL_GAP + LABEL_HEIGHT;

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), Math.max(least, most));

/** Where the arrow rests on an element: off the text of a low one. */
export function pointOn({ left, top, width, height }: Box): Point {
  const middle = height / 2;
  const down = height > TALL ? middle : Math.max(middle, height - TIP_INSIDE);
  return { x: left + width / 2, y: top + down };
}

/** The box and a margin around it, as far as the window shows them. */
function boxInside(box: Box, margin: number, { width, height }: Size): Box {
  const inWidth = (x: number) =>
    Math.round(clamp(x, WINDOW_EDGE, width - WINDOW_EDGE));
  const inHeight = (y: number) =>
    Math.round(clamp(y, WINDOW_EDGE, height - WINDOW_EDGE));
  const left = inWidth(box.left - margin);
  const top = inHeight(box.top - margin);
  return {
    left,
    top,
    width: inWidth(box.left + box.width + margin) - left,
    height: inHeight(box.top + box.height + margin) - top,
  };
}

function isSeen({ left, top, width, height }: Box, room: Size) {
  return (
    left + width > WINDOW_EDGE &&
    top + height > WINDOW_EDGE &&
    left < room.width - WINDOW_EDGE &&
    top < room.height - WINDOW_EDGE
  );
}

/** A mouse arrow that goes to an element, and an outline that then holds it. */
export function createPointer(): Pointer {
  const outline = createElement("div", { className: "target-outline" });
  const name = createElement("span", { className: "target-name" });
  const arrow = createPointerArrow("target-arrow");
  const element = createElement(
    "div",
    { className: "target", attributes: { "aria-hidden": "true" } },
    [outline, name, arrow],
  );
  element.hidden = true;
  const calm =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };

  let drawnAt = 0;
  let goal: Point = { x: 0, y: 0 };
  let anchor: Element | null = null;
  /** Where the arrow is, seen from its goal, and its speed per second. */
  const away = { x: 0, y: 0 };
  const speed = { x: 0, y: 0 };
  let presence = 0;
  /** The element held, and how firmly: 0 not at all, 1 settled. */
  let held: Element | null = null;
  let grip = 0;
  let heldBox: Box | null = null;

  function setGoal(at: Point, subject: Element | null) {
    if (element.hidden) {
      element.hidden = false;
      Object.assign(away, ENTRANCE);
      Object.assign(speed, { x: 0, y: 0 });
    } else if (subject === null || subject !== anchor) {
      away.x += goal.x - at.x;
      away.y += goal.y - at.y;
    }
    goal = at;
    anchor = subject;
  }

  /** A spring that never overshoots, exact for any length of the step. */
  function glide(seconds: number) {
    const left = Math.exp(-PULL_PER_SECOND * seconds);
    for (const axis of ["x", "y"] as const) {
      const pull = speed[axis] + PULL_PER_SECOND * away[axis];
      away[axis] = (away[axis] + pull * seconds) * left;
      speed[axis] = (speed[axis] - PULL_PER_SECOND * pull * seconds) * left;
    }
  }

  function takeHold(subject: Element | null) {
    held = subject;
    if (!subject) return;
    const [radius = ""] =
      getComputedStyle(subject).borderTopLeftRadius.split(" ");
    outline.style.setProperty("--radius", radius);
  }

  function setLabel(label: string) {
    if (name.textContent !== label) name.textContent = label;
    name.hidden = label === "";
  }

  function drawHold(box: Box, room: Size) {
    const spread = (1 - grip) ** 3 * (OUTLINE_START - OUTLINE_GAP);
    const frame = boxInside(box, OUTLINE_GAP + spread, room);
    outline.style.transform = `translate(${frame.left}px, ${frame.top}px)`;
    outline.style.width = `${frame.width}px`;
    outline.style.height = `${frame.height}px`;
    outline.style.opacity = name.style.opacity = String(grip);
    // From the side it is nearest to and at most half as wide as the window,
    // so the label needs no measuring to stay in it.
    const isLeft = box.left + box.width / 2 <= room.width / 2;
    const x = isLeft ? frame.left : frame.left + frame.width;
    const below = Math.round(box.top + box.height + ARROW_ROOM + spread);
    const y =
      box.top >= LABEL_ROOM
        ? frame.top - LABEL_GAP - LABEL_HEIGHT
        : Math.min(below, room.height - WINDOW_EDGE - LABEL_HEIGHT);
    name.style.transform = `translate(${x}px, ${y}px) translateX(${isLeft ? 0 : -100}%)`;
  }

  return {
    element,
    draw({ at, box, subject, label, width, height }, now) {
      if (!at && element.hidden) return;
      const passedMs = calm.matches
        ? Infinity
        : Math.min(now - drawnAt, LONGEST_STEP_MS);
      drawnAt = now;
      if (at) setGoal(at, box && subject);
      if (calm.matches) away.x = away.y = speed.x = speed.y = 0;
      else glide(passedMs / 1000);

      const room = { width, height };
      const isThere = Math.hypot(away.x, away.y) < ARRIVED_PX;
      const next = at && box && isThere && isSeen(box, room) ? box : null;
      if (!next || held !== anchor) {
        grip = Math.max(0, grip - passedMs / RELEASE_MS);
      }
      if (next && grip === 0) takeHold(anchor);
      if (next && held === anchor) {
        grip = Math.min(1, grip + passedMs / CLOSE_MS);
        heldBox = next;
        setLabel(label);
      }

      presence = clamp(presence + (at ? passedMs : -passedMs) / FADE_MS, 0, 1);
      element.style.opacity = String(presence);
      arrow.style.transform = `translate(${(goal.x + away.x).toFixed(1)}px, ${(goal.y + away.y).toFixed(1)}px)`;
      if (heldBox) drawHold(heldBox, room);
      if (grip === 0) heldBox = null;
      if (!at && presence === 0) element.hidden = true;
    },
  };
}
