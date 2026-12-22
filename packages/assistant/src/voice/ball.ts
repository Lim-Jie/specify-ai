import { createElement } from "../dom.js";

export type BallPalette = {
  /** The sky over the water. */
  light: string;
  /** The water at its surface. */
  base: string;
  /** The bottom of the water, and the shade around the ball. */
  deep: string;
};

export const BALL_PALETTES = {
  blue: { light: "#7dbbff", base: "#2f7bf6", deep: "#1a44c9" },
  orange: { light: "#ffa95f", base: "#f97316", deep: "#c8460d" },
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

type Wave = {
  /** The colour the water reaches further down. */
  depth: "base" | "deep";
  opacity: number;
  /** Where the water stands, from the top of the ball. */
  level: number;
  /** How many waves fit across the ball. */
  count: number;
  /** How far it runs in a second at rest, negative for the other way. */
  pace: number;
  start: number;
};

/** From the back to the front. Lengths are shares of the ball's width. */
const WAVES: readonly Wave[] = [
  {
    depth: "base",
    opacity: 0.34,
    level: 0.36,
    count: 0.8,
    pace: -0.1,
    start: 0.1,
  },
  {
    depth: "base",
    opacity: 0.62,
    level: 0.5,
    count: 0.95,
    pace: 0.13,
    start: 0.62,
  },
  {
    depth: "deep",
    opacity: 0.95,
    level: 0.64,
    count: 0.7,
    pace: -0.16,
    start: 0.3,
  },
];
/** How far down the water takes to reach its full colour. */
const WATER_DEPTH = 0.42;
/** Points along a wave: enough to look round at 160 pixels. */
const WAVE_POINTS = 28;
const REST_HEIGHT = 0.035;
/** What a loud voice adds to the height and to the speed of the waves. */
const LOUD_HEIGHT = 0.12;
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

/** Two sines that rarely meet in the same way, highest in the middle. */
function heightAt(x: number, { count, start }: Wave, run: number) {
  const swell = Math.sin(2 * Math.PI * (x * count + start + run));
  const ripple = Math.sin(2 * Math.PI * (x * count * 1.9 - start + run * 1.4));
  const reach = 0.45 + 0.55 * Math.sin(Math.PI * x);
  return (swell * 0.76 + ripple * 0.24) * reach;
}

function drawWave(
  pen: CanvasRenderingContext2D,
  palette: BallPalette,
  wave: Wave,
  { run, height }: { run: number; height: number },
) {
  pen.beginPath();
  pen.moveTo(0, 1);
  for (let point = 0; point <= WAVE_POINTS; point += 1) {
    const x = point / WAVE_POINTS;
    pen.lineTo(x, wave.level + height * heightAt(x, wave, run));
  }
  pen.lineTo(1, 1);
  const surface = wave.level - height;
  const water = pen.createLinearGradient(0, surface, 0, surface + WATER_DEPTH);
  water.addColorStop(0, palette.base);
  water.addColorStop(1, palette[wave.depth]);
  pen.globalAlpha = wave.opacity;
  pen.fillStyle = water;
  pen.fill();
  pen.globalAlpha = 1;
}

/** Fills a square of 1 by 1, which the stylesheet rounds off. */
function drawBall(
  pen: CanvasRenderingContext2D,
  palette: BallPalette,
  { flow, motion }: { flow: number; motion: number },
) {
  pen.fillStyle = palette.light;
  pen.fillRect(0, 0, 1, 1);
  const sky = pen.createRadialGradient(0.36, 0.14, 0, 0.36, 0.14, 0.6);
  sky.addColorStop(0, "rgba(255, 255, 255, 0.8)");
  sky.addColorStop(1, "rgba(255, 255, 255, 0)");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 1, 1);

  const height = REST_HEIGHT + LOUD_HEIGHT * motion;
  for (const wave of WAVES) {
    drawWave(pen, palette, wave, { run: flow * wave.pace, height });
  }

  // Darker towards the edge that is away from the light, so that it is round.
  const edge = pen.createRadialGradient(0.42, 0.36, 0.34, 0.5, 0.5, 0.52);
  edge.addColorStop(0, `${palette.deep}00`);
  edge.addColorStop(1, `${palette.deep}66`);
  pen.fillStyle = edge;
  pen.fillRect(0, 0, 1, 1);
}

/** The assistant's face: a ball of water whose waves follow the voice. */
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

  function draw() {
    if (!pen || width === 0) return;
    const ratio = Math.min(window.devicePixelRatio, MOST_PIXEL_RATIO);
    const pixels = Math.round(width * ratio);
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    pen.setTransform(pixels, 0, 0, pixels, 0, 0);
    drawBall(pen, palette, { flow, motion });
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
    element.style.background = `linear-gradient(${palette.light}, ${palette.base} 55%, ${palette.deep})`;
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
