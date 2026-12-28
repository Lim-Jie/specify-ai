// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { clampBox, contrastOf, focusPicture } from "./focus-picture.js";

const pixels = (...colours: [number, number, number][]) =>
  colours.flatMap((colour) => [...colour, 255]);

describe("contrastOf", () => {
  it.each([
    ["dark on white", pixels([255, 255, 255]), "#09090b"],
    ["dark on a light yellow", pixels([240, 220, 60]), "#09090b"],
    ["light on black", pixels([0, 0, 0]), "#ffffff"],
    ["light on a deep blue", pixels([20, 40, 200]), "#ffffff"],
    [
      "light where most of it is dark",
      pixels([255, 255, 255], [10, 10, 10], [20, 20, 20]),
      "#ffffff",
    ],
  ])("is %s", (_name, background, colour) => {
    expect(contrastOf(background)).toBe(colour);
  });
});

describe("clampBox", () => {
  const size = { width: 1280, height: 800 };

  it("leaves room for the corners of a section as wide as the picture", () => {
    expect(
      clampBox({ left: 0, top: 100, width: 1280, height: 300 }, size, 9),
    ).toEqual({ left: 9, top: 100, width: 1262, height: 300 });
  });

  it("gives nothing for a box outside the picture", () => {
    expect(
      clampBox({ left: 0, top: 900, width: 200, height: 50 }, size, 9),
    ).toBeNull();
  });
});

describe("focusPicture", () => {
  afterEach(() => vi.restoreAllMocks());

  /** What it fills, and which parts of the sharp picture it puts back. */
  function draw(corners: boolean) {
    const fillRect = vi.fn();
    const drawImage = vi.fn();
    const getImageData = () => ({ data: pixels([255, 255, 255]) });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillRect,
      drawImage,
      getImageData,
    } as unknown as RenderingContext);
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: 1280, height: 800 });
    const boxes = [
      { left: 100, top: 100, width: 200, height: 50 },
      // As wide as the picture.
      { left: 0, top: 500, width: 1280, height: 100 },
    ];
    focusPicture(canvas, { boxes, scale: 1, shade: true, corners });
    const isPart = (call: unknown[]) => call.length === 9 && call[7] !== 8;
    return {
      filled: fillRect.mock.calls,
      clear: drawImage.mock.calls
        .filter(isPart)
        .map((call): unknown[] => call.slice(5)),
    };
  }

  it("draws no line where before and after are compared", () => {
    const { filled, clear } = draw(false);
    expect(filled).toEqual([[0, 0, 1280, 800]]);
    expect(clear).toEqual([
      [100, 100, 200, 50],
      [0, 500, 1280, 100],
    ]);
  });

  it("marks the four corners of what an ordinary comment is about", () => {
    const { filled, clear } = draw(true);
    expect(filled).toHaveLength(1 + 2 * 4 * 2);
    expect(clear[0]).toEqual([96, 96, 208, 58]);
  });
});
