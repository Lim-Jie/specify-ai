import { describe, expect, it } from "vitest";

import { placeBeside } from "./place-beside.js";

const FRAME = { width: 600, height: 400 };
const BOX = { width: 180, height: 80 };

describe("placeBeside", () => {
  it("goes under the subject", () => {
    expect(
      placeBeside({ left: 40, top: 100, width: 120, height: 30 }, BOX, FRAME),
    ).toEqual({ left: 40, top: 142 });
  });

  it("leaves room for the name and the arrow of a subject at the top", () => {
    expect(
      placeBeside({ left: 40, top: 5, width: 120, height: 30 }, BOX, FRAME),
    ).toEqual({ left: 40, top: 83 });
  });

  it("goes above a subject at the bottom, inside the frame", () => {
    expect(
      placeBeside({ left: 560, top: 350, width: 30, height: 30 }, BOX, FRAME),
    ).toEqual({ left: 408, top: 236 });
  });

  it("goes beside a subject as tall as the frame", () => {
    expect(
      placeBeside({ left: 0, top: -10, width: 200, height: 500 }, BOX, FRAME),
    ).toEqual({ left: 212, top: 12 });
  });

  it("takes a corner when the subject fills the frame", () => {
    expect(
      placeBeside({ left: 0, top: 0, width: 600, height: 400 }, BOX, FRAME),
    ).toEqual({ left: 408, top: 308 });
  });
});
