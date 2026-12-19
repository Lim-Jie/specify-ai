/*!
 * The four corners are ported from TargetCursor by React Bits (https://reactbits.dev).
 * Copyright (c) 2026 David Haz. MIT + Commons Clause, see THIRD_PARTY_LICENSES.md.
 */
import { createElement, createPointerArrow } from "../dom.js";

type Spring = { at: number; speed: number };
export type Point = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number };

const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;
const PADDING = 6;
const CORNER_SIZE = 14;
/** How far outside their place the corners start. */
const OPENING = 16;
/** The label needs this much above the element, and goes under it otherwise. */
const LABEL_ROOM = 28;
const LABEL_GAP = 4;
/** Corners of what is wider or taller than the window stay this far inside. */
const EDGE = 2;
/** What the arrow takes of the room under an element. */
export const ARROW_ROOM = 14;
/** The arrow comes in from here, beside the first place it goes to. */
const ENTRANCE = { x: 140, y: 110 };
/** This near, the arrow has arrived and the corners close. */
const ARRIVED_WITHIN = 8;
/** Pointed at from below while the arrow would cover what it points at. */
const COVERED_BELOW = 120;

/** Half a second to get there, and a fifth to take hold, a little bouncy. */
const GLIDE = 11;
const SNAP = 4.6 / 0.2;

const rest = (at = 0): Spring => ({ at, speed: 0 });

function pull(
  spring: Spring,
  goal: number,
  { stiffness, damping }: { stiffness: number; damping: number },
  seconds: number,
) {
  const steps = 2;
  for (let step = 0; step < steps; step += 1) {
    const force =
      stiffness * stiffness * (goal - spring.at) -
      2 * damping * stiffness * spring.speed;
    spring.speed += (force * seconds) / steps;
    spring.at += (spring.speed * seconds) / steps;
  }
}
const GLIDING = { stiffness: GLIDE, damping: 1 };
const SNAPPING = { stiffness: SNAP, damping: 0.62 };
const FADING = { stiffness: SNAP, damping: 1 };

/** A corner of an element partly in the window, kept in the window. */
function keepInside(at: number, start: number, size: number, most: number) {
  if (start + size <= 0 || start >= most) return at;
  return Math.min(Math.max(at, EDGE), most - EDGE);
}

/** Where the arrow rests on an element, without hiding a small one. */
export function pointOn({ left, top, width, height }: Box): Point {
  return {
    x: left + width / 2,
    y:
      height > COVERED_BELOW
        ? top + height / 2
        : top + height - Math.min(6, height / 4),
  };
}

type Goal = {
  /** Where the arrow goes, null for nowhere. */
  at: Point | null;
  /** What the corners take hold of there: where `subject` is now. */
  box: Box | null;
  subject: Element | null;
  label: string;
  /** The window it is drawn in. */
  width: number;
  height: number;
};

export type TargetCursor = {
  element: HTMLElement;
  /** Moves on by one frame, and fades out when it has nowhere to go. */
  draw: (goal: Goal, now: number) => void;
};

/** The assistant's mouse arrow, and four corners around what it points at. */
export function createTargetCursor(): TargetCursor {
  const corners = CORNERS.map(() =>
    createElement("span", { className: "target-corner" }),
  );
  const name = createElement("span", { className: "target-name" });
  const arrow = createPointerArrow("target-arrow");
  const element = createElement(
    "div",
    { className: "target", attributes: { "aria-hidden": "true" } },
    [...corners, name, arrow],
  );
  element.hidden = true;

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const x = rest();
  const y = rest();
  const presence = rest();
  /** 0 with the corners open and unseen, 1 with them closed. */
  const hold = rest();
  let last = 0;
  let before: { at: Point; subject: Element | null } | null = null;
  let hasArrived = false;

  function glide(at: Point, subject: Element | null, seconds: number) {
    if (before && subject && subject === before.subject) {
      // The page scrolled under it: it goes along instead of catching up.
      x.at += at.x - before.at.x;
      y.at += at.y - before.at.y;
    } else if (before?.subject !== subject) {
      hasArrived = false;
    }
    before = { at, subject };
    pull(x, at.x, GLIDING, seconds);
    pull(y, at.y, GLIDING, seconds);
    hasArrived ||= Math.hypot(at.x - x.at, at.y - y.at) < ARRIVED_WITHIN;
  }

  function drawCorners(box: Box, view: { width: number; height: number }) {
    const open = (1 - hold.at) * OPENING;
    const halfWidth = box.width / 2 + PADDING + open;
    const halfHeight = box.height / 2 + PADDING + open;
    const size = Math.min(
      CORNER_SIZE,
      Math.max(4, Math.min(halfWidth, halfHeight)),
    );
    corners.forEach((corner, index) => {
      const [sideX = 0, sideY = 0] = CORNERS[index] ?? [];
      const left = keepInside(
        box.left + box.width / 2 + sideX * halfWidth,
        box.left,
        box.width,
        view.width,
      );
      const top = keepInside(
        box.top + box.height / 2 + sideY * halfHeight,
        box.top,
        box.height,
        view.height,
      );
      corner.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) rotate(${index * 90}deg)`;
      corner.style.width = corner.style.height = `${size.toFixed(1)}px`;
    });
  }

  function drawName(box: Box, label: string, width: number) {
    if (name.textContent !== label) name.textContent = label;
    const top =
      box.top - PADDING < LABEL_ROOM
        ? box.top + box.height + PADDING + LABEL_GAP + ARROW_ROOM
        : box.top - PADDING - LABEL_GAP - name.offsetHeight;
    const isRight = box.left + box.width / 2 > width / 2 + 1;
    const left = isRight
      ? box.left + box.width + PADDING - name.offsetWidth
      : box.left - PADDING;
    const within = Math.min(left, width - name.offsetWidth - LABEL_GAP);
    name.style.transform = `translate3d(${Math.max(LABEL_GAP, within)}px, ${top}px, 0)`;
  }

  return {
    element,
    draw({ at, box, subject, label, width, height }, now) {
      if (!at && element.hidden) {
        last = 0;
        return;
      }
      if (at && element.hidden) {
        element.hidden = false;
        before = null;
        hold.at = 0;
        x.at = at.x + ENTRANCE.x;
        y.at = at.y + ENTRANCE.y;
        x.speed = y.speed = 0;
      }
      const passed = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      // One long step settles every spring where no motion is wanted.
      const steps = calm.matches ? 120 : 1;
      const seconds = calm.matches ? 1 / 60 : passed;
      last = now;
      for (let step = 0; step < steps; step += 1) {
        pull(presence, at ? 1 : 0, FADING, seconds);
        if (at) glide(at, box ? subject : null, seconds);
        const isHeld = box !== null && hasArrived;
        pull(hold, isHeld ? 1 : 0, isHeld ? SNAPPING : FADING, seconds);
      }
      if (!at && presence.at < 0.02) {
        element.hidden = true;
        return;
      }
      const seen = Math.min(Math.max(presence.at, 0), 1);
      // Each part fades by itself: faded as a group, the corners would no
      // longer see the page they take their colour from.
      arrow.style.opacity = seen.toFixed(3);
      arrow.style.transform = `translate3d(${x.at.toFixed(2)}px, ${y.at.toFixed(2)}px, 0)`;

      const strength = box ? seen * Math.min(Math.max(hold.at, 0), 1) : 0;
      for (const corner of corners) {
        corner.style.opacity = strength.toFixed(3);
      }
      name.style.opacity = label ? strength.toFixed(3) : "0";
      if (!box) {
        hold.at = 0;
        return;
      }
      drawCorners(box, { width, height });
      drawName(box, label, width);
    },
  };
}
