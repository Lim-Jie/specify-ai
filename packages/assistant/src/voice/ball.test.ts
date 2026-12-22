import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BALL_PALETTES, createBall } from "./ball.js";

const FRAME_MS = 16;

let now = 0;
let waiting = new Map<number, FrameRequestCallback>();

function runFrames(count: number) {
  for (let ran = 0; ran < count; ran += 1) {
    now += FRAME_MS;
    const due = [...waiting.values()];
    waiting.clear();
    for (const run of due) run(now);
  }
}

function scaleOf(element: HTMLElement) {
  return Number(/scale\((.+)\)/.exec(element.style.transform)?.[1]);
}

beforeEach(() => {
  now = 0;
  waiting = new Map();
  let ids = 0;
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    ids += 1;
    waiting.set(ids, run);
    return ids;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => waiting.delete(id));
  // What jsdom answers as well, without its warning.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("createBall", () => {
  it("schedules no frame while it is asleep", () => {
    const ball = createBall({ palette: BALL_PALETTES.blue });
    expect(waiting.size).toBe(1);

    ball.setAwake(false);
    ball.setLevel({ motion: 1, size: 1 });
    expect(waiting.size).toBe(0);

    ball.setAwake(true);
    ball.setAwake(true);
    expect(waiting.size).toBe(1);
  });

  it("swells for a loud voice faster than it falls back", () => {
    const { element, setLevel } = createBall({ palette: BALL_PALETTES.blue });
    setLevel({ motion: 1, size: 1 });
    runFrames(8);
    const risen = scaleOf(element);
    runFrames(100);
    expect(scaleOf(element)).toBeCloseTo(1.3, 2);

    setLevel({ motion: 0, size: 0 });
    runFrames(8);
    expect(1.3 - scaleOf(element)).toBeLessThan(risen - 1);
    runFrames(200);
    expect(scaleOf(element)).toBeCloseTo(1, 2);
  });

  it("leaves nothing behind", () => {
    const ball = createBall({ palette: BALL_PALETTES.orange });
    document.body.append(ball.element);
    ball.destroy();
    expect(waiting.size).toBe(0);
    expect(ball.element.isConnected).toBe(false);
  });
});
