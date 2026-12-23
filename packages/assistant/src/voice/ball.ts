import { createElement } from "../dom.js";
import { drawBall } from "./ball-picture.js";
import type { BallPalette } from "./ball-picture.js";

export const BALL_PALETTES = {
  blue: {
    light: "#a4c8f4",
    sky: "#4a8ae2",
    deep: "#0b38a8",
    fold: "#1a37b0",
    glint: "#36c2e8",
  },
  orange: {
    light: "#ffc48c",
    sky: "#ec8234",
    deep: "#a83a00",
    fold: "#a82a0a",
    glint: "#ffb42c",
  },
} as const satisfies Record<string, BallPalette>;

type Level = {
  /** How lively it is, from 0 at rest to 1 for a loud voice. */
  motion: number;
  /** How far it swells, from 0 at rest to 1 for a loud voice. */
  size: number;
};

export type Ball = {
  element: HTMLElement;
  /** May be called on every animation frame. */
  setLevel: (level: Level) => void;
  /** Asleep it holds still and schedules no frame. It starts awake. */
  setAwake: (awake: boolean) => void;
  destroy: () => void;
};

/** What a loud voice adds to the speed of what moves inside. */
const LOUD_SPEED = 2.2;

const SWELL = 0.3;
/** For a User who asked for less motion, whose picture stands still as well. */
const CALM_SWELL = 0.08;
/** A voice is seen at once, and dies away. */
const RISE_MS = 70;
const FALL_MS = 260;
/** A hidden tab gets no frames, and must not jump when it is back. */
const LONGEST_STEP_MS = 50;
const MOST_PIXEL_RATIO = 2;

const asShare = (value: number) => Math.min(Math.max(value, 0), 1);

function approach(from: number, to: number, passedMs: number) {
  const patienceMs = to > from ? RISE_MS : FALL_MS;
  return from + (to - from) * (1 - Math.exp(-passedMs / patienceMs));
}

/**
 * The assistant's face: a ball of glass, with water and silk in it that follow
 * the voice.
 */
export function createBall({ palette }: { palette: BallPalette }): Ball {
  const canvas = createElement("canvas");
  const element = createElement(
    "span",
    { className: "ball", attributes: { "aria-hidden": "true" } },
    [canvas],
  );
  const pen = canvas.getContext("2d");
  const calm =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };

  let goal: Level = { motion: 0, size: 0 };
  let motion = 0;
  let size = 0;
  let flow = 0;
  let width = 0;
  let frame = 0;
  let steppedAt = 0;
  let sizes: ResizeObserver | null = null;

  /** Without WebGL: the same colours, standing still. */
  function paintFlat() {
    element.style.background = `linear-gradient(${palette.light} 12%, ${palette.sky} 52%, ${palette.deep})`;
  }

  function draw() {
    if (!pen || width === 0) return;
    const ratio = Math.min(window.devicePixelRatio, MOST_PIXEL_RATIO);
    const pixels = Math.round(width * ratio);
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    if (!drawBall(pen, pixels, palette, { flow, motion })) paintFlat();
  }

  function step(now: number) {
    frame = requestAnimationFrame(step);
    const passedMs = Math.min(now - steppedAt, LONGEST_STEP_MS);
    steppedAt = now;
    size = approach(size, goal.size, passedMs);
    const swell = calm.matches ? CALM_SWELL : SWELL;
    element.style.transform = `scale(${(1 + swell * size).toFixed(4)})`;
    if (calm.matches) return;
    motion = approach(motion, goal.motion, passedMs);
    flow += (passedMs / 1000) * (1 + LOUD_SPEED * motion);
    draw();
  }

  function setAwake(awake: boolean) {
    if (awake === frame > 0) return;
    cancelAnimationFrame(frame);
    frame = awake ? requestAnimationFrame(step) : 0;
  }

  if (pen) {
    // Also draws the one picture of a ball that is asleep or calm.
    sizes = new ResizeObserver(([entry]) => {
      width = entry?.contentRect.width ?? 0;
      draw();
    });
    sizes.observe(element);
  } else {
    paintFlat();
  }
  setAwake(true);

  return {
    element,
    setLevel(level) {
      goal = { motion: asShare(level.motion), size: asShare(level.size) };
    },
    setAwake,
    destroy() {
      setAwake(false);
      sizes?.disconnect();
      element.remove();
    },
  };
}
