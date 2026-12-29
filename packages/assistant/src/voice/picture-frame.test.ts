// @vitest-environment jsdom
import type { PictureBox } from "@workspace/widget-core";
import { beforeEach, describe, expect, it } from "vitest";

import { frameFor } from "./picture-frame.js";
import type { Placement } from "./picture-frame.js";
import { pick, showPage } from "./test-page.js";

const PAGE_HEIGHT = 5000;
const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
});

const placed = (at: PictureBox | null, scrollY: number): Placement => ({
  scrollY,
  boxes: new Map([[pick("#one"), at]]),
  subject: null,
});

function frame(
  before: Placement,
  after: Placement,
  { isFixed }: { isFixed: boolean } = { isFixed: false },
) {
  return frameFor([pick("#one")], [before, after], { page: document, isFixed });
}

beforeEach(() => {
  showPage('<p id="one">One</p>');
  Object.assign(window, { innerWidth: 1000, innerHeight: 800 });
  Object.defineProperty(document.body, "scrollHeight", {
    configurable: true,
    value: PAGE_HEIGHT,
  });
});

describe("frameFor", () => {
  it("shows the window as it is when the change is in it", () => {
    const at = placed(box(100, 300, 200, 50), 900);
    expect(frame(at, at)).toEqual({
      band: null,
      size: { width: 1000, height: 800 },
      areas: [box(100, 300, 200, 50)],
    });
  });

  it("shows the window for a dialog over a page that was scrolled", () => {
    // It would be in the window on a page that is as short as this, too.
    const taller = placed(box(700, 100, 200, 900), 900);
    expect(frame(taller, taller, { isFixed: true })).toEqual({
      band: null,
      size: { width: 1000, height: 800 },
      areas: [box(700, 100, 200, 700)],
    });
  });

  it("shows the part of the page that holds what is out of the window", () => {
    const at = placed(box(100, 2000, 200, 50), 900);
    expect(frame(at, at)).toEqual({
      band: { top: 2876, height: 800 },
      size: { width: 1000, height: 800 },
      areas: [box(100, 24, 200, 50)],
    });
  });

  it("shows all of what is taller than the window", () => {
    const at = placed(box(100, 50, 200, 1500), 900);
    expect(frame(at, at)).toMatchObject({
      band: { top: 926, height: 1548 },
      areas: [box(100, 24, 200, 1500)],
    });
  });

  it("shows the same part of the page when that was scrolled in between", () => {
    // What is new makes the page longer, and it was scrolled to its end.
    expect(
      frame(placed(null, 3900), placed(box(100, 480, 200, 300), 4200)),
    ).toMatchObject({
      band: { top: 4200, height: 800 },
      areas: [box(100, 480, 200, 300)],
    });
  });

  it("has nothing to show when the change is nowhere", () => {
    expect(frame(placed(null, 0), placed(null, 0)).areas).toEqual([]);
  });
});
