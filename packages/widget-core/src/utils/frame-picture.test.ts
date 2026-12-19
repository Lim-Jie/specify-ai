import { describe, expect, it } from "vitest";

import { framePicture } from "./frame-picture.js";
import type { PictureBox } from "./frame-picture.js";

const page = { width: 1280, height: 800 };
const frame = { width: 180, height: 220 };

/** Where the element ends up inside the frame. */
function shownAt(element: PictureBox) {
  const picture = framePicture(page, element, frame);
  const scale = picture.width / page.width;
  const left = picture.left + element.left * scale;
  const top = picture.top + element.top * scale;
  return {
    left,
    top,
    right: left + element.width * scale,
    bottom: top + element.height * scale,
  };
}

describe("framePicture", () => {
  it.each([
    ["a wide header", { left: 0, top: 0, width: 1280, height: 64 }],
    ["a headline", { left: 120, top: 200, width: 560, height: 180 }],
    ["a button in the corner", { left: 1200, top: 760, width: 60, height: 30 }],
    ["a tall column", { left: 900, top: 40, width: 200, height: 740 }],
  ])("shows the whole of %s", (_name, element) => {
    const box = shownAt(element);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(frame.width);
    expect(box.bottom).toBeLessThanOrEqual(frame.height);
  });

  it("keeps some of the page around a small element", () => {
    const button = { left: 600, top: 400, width: 40, height: 20 };
    expect(framePicture(page, button, frame).width).toBe(640);
  });

  it("leaves no gap beside an element at the edge of the page", () => {
    const button = { left: 0, top: 0, width: 40, height: 20 };
    expect(framePicture(page, button, frame)).toMatchObject({
      left: 0,
      top: 0,
    });
  });

  it("shows the whole page without an element", () => {
    expect(framePicture(page, null, frame)).toMatchObject({
      left: 0,
      width: 180,
      height: 112.5,
    });
  });

  it("leaves no gap beside an element as wide as the page", () => {
    const section = { left: 0, top: 300, width: 1280, height: 400 };
    expect(
      framePicture({ width: 1280, height: 900 }, section, {
        width: 320,
        height: 200,
      }),
    ).toMatchObject({ left: 0, width: 320 });
  });

  it("ignores the part of an element outside the window", () => {
    const section = { left: 0, top: 600, width: 1280, height: 4000 };
    const picture = framePicture(page, section, frame);
    expect(picture.width).toBe(180);
  });
});
