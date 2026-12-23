// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { toHex } from "./colour.js";

afterEach(() => vi.restoreAllMocks());

/** jsdom paints nothing, so the canvas gives back the pixel a browser would. */
function paintAs(pixel: number[]) {
  const painted: string[] = [];
  const context = {
    fillStyle: "",
    fillRect() {
      painted.push(this.fillStyle);
    },
    getImageData: () => ({ data: Uint8ClampedArray.from(pixel) }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as never,
  );
  return painted;
}

describe("toHex", () => {
  it.each([
    ["rgb(29, 78, 216)", "#1D4ED8"],
    ["rgba(29, 78, 216, 1)", "#1D4ED8"],
    ["rgb(0.4, 254.6, 9)", "#00FF09"],
  ])("reads %s", (value, hex) => {
    expect(toHex(value)).toBe(hex);
  });

  it.each(["rgba(0, 0, 0, 0)", "rgba(29, 78, 216, 0.5)", "16px", "auto"])(
    "gives nothing for %s, which is not a solid colour",
    (value) => {
      expect(toHex(value)).toBeNull();
    },
  );

  it.each([
    "oklch(0.623 0.214 259.815)",
    "lab(52.2 -6.6 -61.3)",
    "color(display-p3 0.26 0.51 0.96)",
  ])("reads %s, a colour beyond rgb(), as the browser paints it", (value) => {
    const painted = paintAs([59, 130, 246, 255]);
    expect(toHex(value)).toBe("#3B82F6");
    expect(painted).toEqual([value]);
  });

  it("gives nothing for a colour beyond rgb() that is not solid", () => {
    paintAs([59, 130, 246, 128]);
    expect(toHex("oklch(0.623 0.214 259.815 / 0.5)")).toBeNull();
  });

  it("gives nothing when the browser has no canvas to paint on", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(toHex("oklch(0.623 0.214 259.815)")).toBeNull();
  });
});
