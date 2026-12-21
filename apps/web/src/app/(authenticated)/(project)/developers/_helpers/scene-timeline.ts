import { cubicBezier } from "motion";

/** A moment and a length are in milliseconds, from the start of the loop. */
export type Span = { from: number; until: number };

export type Point = { x: number; y: number };

export type CursorStop = {
  /** The `data-target` it is on. */
  target: string;
  /** When it is there, or when it presses. */
  at: number;
  isPress?: boolean;
};

/** How long something takes to appear or to go. */
export const FADE = 240;
const TRAVEL = 680;
/** How long the cursor rests on a target before and after it presses. */
const SETTLE = 140;
const PRESS_DOWN = 90;
const PRESS_UP = 200;

const fade = cubicBezier(0.2, 0, 0, 1);
const glide = cubicBezier(0.45, 0, 0.15, 1);

export function getProgress(time: number, from: number, length: number) {
  if (length <= 0) return time < from ? 0 : 1;
  return Math.min(Math.max((time - from) / length, 0), 1);
}

/** From 0 to 1 and back to 0. */
export function getVisibility(time: number, { from, until }: Span) {
  return (
    fade(getProgress(time, from, FADE)) *
    (1 - fade(getProgress(time, until, FADE)))
  );
}

export function getTypedText(text: string, time: number, typing: Span) {
  const progress = getProgress(time, typing.from, typing.until - typing.from);
  return text.slice(0, Math.round(progress * text.length));
}

/** How far down a press is: 1 at the moment itself, 0 before and after. */
export function getPressDepth(time: number, at: number) {
  return time < at
    ? getProgress(time, at - PRESS_DOWN, PRESS_DOWN)
    : 1 - getProgress(time, at, PRESS_UP);
}

/** Where the cursor is, on its way in a slight curve between two stops. */
export function getCursorPoint(
  path: readonly CursorStop[],
  points: Record<string, Point>,
  time: number,
): Point | null {
  const nextIndex = path.findIndex((stop) => stop.at > time);
  const next = path.at(nextIndex);
  const previous = path[nextIndex - 1] ?? next;
  if (!next || !previous) return null;

  const start = points[previous.target];
  const end = points[next.target];
  if (!start || !end) return null;

  const arrival = next.isPress ? next.at - SETTLE : next.at;
  const departure = Math.max(previous.at + SETTLE, arrival - TRAVEL);
  const progress = glide(getProgress(time, departure, arrival - departure));
  const bend = Math.sin(Math.PI * progress) * 0.06;
  const across = end.x - start.x;
  const down = end.y - start.y;
  return {
    x: start.x + across * progress - down * bend,
    y: start.y + down * progress + across * bend,
  };
}
