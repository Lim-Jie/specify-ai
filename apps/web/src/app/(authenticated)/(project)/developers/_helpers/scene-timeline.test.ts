import { describe, expect, it } from "vitest";
import {
  FADE,
  getCursorPoint,
  getPressDepth,
  getTypedText,
  getVisibility,
  type CursorStop,
} from "./scene-timeline";

describe("getTypedText", () => {
  it("goes from nothing to the whole text", () => {
    const typing = { from: 100, until: 500 };
    expect(getTypedText("site", 0, typing)).toBe("");
    expect(getTypedText("site", 300, typing)).toBe("si");
    expect(getTypedText("site", 900, typing)).toBe("site");
  });
});

describe("getVisibility", () => {
  it("is 0 before, 1 between its two fades and 0 after", () => {
    const span = { from: 1000, until: 2000 };
    expect(getVisibility(1000, span)).toBe(0);
    expect(getVisibility(1000 + FADE, span)).toBe(1);
    expect(getVisibility(2000 + FADE, span)).toBe(0);
  });
});

describe("getPressDepth", () => {
  it("is deepest at the moment of the press", () => {
    expect(getPressDepth(500, 1000)).toBe(0);
    expect(getPressDepth(1000, 1000)).toBe(1);
    expect(getPressDepth(2000, 1000)).toBe(0);
  });
});

describe("getCursorPoint", () => {
  const path: CursorStop[] = [
    { target: "rest", at: 0 },
    { target: "button", at: 1000, isPress: true },
    { target: "rest", at: 3000 },
  ];
  const points = { rest: { x: 10, y: 20 }, button: { x: 110, y: 80 } };

  it("is still on the target around the press", () => {
    for (const time of [900, 1000, 1100]) {
      const { x, y } = getCursorPoint(path, points, time) ?? { x: 0, y: 0 };
      expect(x).toBeCloseTo(points.button.x);
      expect(y).toBeCloseTo(points.button.y);
    }
  });

  it("ends the loop where the next one starts", () => {
    expect(getCursorPoint(path, points, 0)).toEqual(points.rest);
    const { x, y } = getCursorPoint(path, points, 2999) ?? { x: 0, y: 0 };
    expect(x).toBeCloseTo(points.rest.x, 1);
    expect(y).toBeCloseTo(points.rest.y, 1);
  });

  it("is nowhere until its target has been measured", () => {
    expect(getCursorPoint(path, {}, 500)).toBeNull();
  });
});
