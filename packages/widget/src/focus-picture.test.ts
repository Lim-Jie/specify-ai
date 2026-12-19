import { describe, expect, it } from "vitest";

import { clampBox, contrastOf } from "./focus-picture.js";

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
      clampBox({ left: 0, top: 100, width: 1280, height: 300 }, size),
    ).toEqual({ left: 9, top: 100, width: 1262, height: 300 });
  });

  it("gives nothing for a box outside the picture", () => {
    expect(
      clampBox({ left: 0, top: 900, width: 200, height: 50 }, size),
    ).toBeNull();
  });
});
