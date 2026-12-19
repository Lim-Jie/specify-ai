import { describe, expect, it } from "vitest";

import { placeAtElement } from "./spectate-button.js";

const button = { width: 120, height: 40 };
const frame = { width: 1000, height: 800 };
const place = (left: number, top: number, width: number, height: number) =>
  placeAtElement({ left, top, width, height }, button, frame);

describe("placeAtElement", () => {
  it("stands centred above a small element", () => {
    expect(place(400, 300, 200, 50)).toEqual({ left: 440, top: 252 });
  });

  it("goes below when there is no room above", () => {
    expect(place(400, 20, 200, 50)).toEqual({ left: 440, top: 78 });
  });

  it("stands inside a tall element, where it is in the window", () => {
    expect(place(0, 100, 1000, 600)?.top).toBe(112);
    expect(place(0, -300, 1000, 600)?.top).toBe(12);
  });

  it("keeps off the edges of the window", () => {
    expect(place(970, 300, 100, 50)?.left).toBe(868);
    expect(place(-80, 300, 100, 50)?.left).toBe(12);
  });

  it.each([
    ["above", 400, -60, 200, 50],
    ["below", 400, 800, 200, 50],
    ["left of", -210, 300, 200, 50],
    ["right of", 1000, 300, 200, 50],
  ])("has no place for an element %s the window", (_, ...box) => {
    expect(place(...box)).toBeNull();
  });
});
