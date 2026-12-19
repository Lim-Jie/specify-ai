import { describe, expect, it } from "vitest";

import { fitCorners } from "./corners.js";

const view = { width: 1280, height: 800 };

describe("fitCorners", () => {
  it("leaves a box well inside the window alone", () => {
    const box = { left: 100, top: 100, width: 300, height: 200 };
    expect(fitCorners(box, view)).toEqual(box);
  });

  it("brings the corners of a full width section into the window", () => {
    expect(
      fitCorners({ left: 0, top: 120, width: 1280, height: 2000 }, view),
    ).toEqual({ left: 11, top: 120, width: 1258, height: 669 });
  });

  it("leaves a box scrolled out of the window where it is", () => {
    const box = { left: 100, top: -500, width: 300, height: 200 };
    expect(fitCorners(box, view)).toEqual(box);
  });
});
