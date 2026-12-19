import { expect, it } from "vitest";

import { holePath } from "./focus-shade.js";

it("covers the window but for the element and a little room around it", () => {
  expect(holePath({ left: 100, top: 50, width: 200, height: 40 })).toBe(
    "polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, 96.0px 46.0px, 304.0px 46.0px, 304.0px 94.0px, 96.0px 94.0px, 96.0px 46.0px)",
  );
});
