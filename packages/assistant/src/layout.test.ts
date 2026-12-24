import { describe, expect, it } from "vitest";

import { placeParts } from "./layout.js";

describe("placeParts", () => {
  it("puts the panel beside the menu, and under it at the top", () => {
    expect(placeParts("bottom-right").dock).toContain(
      "right: 76px; bottom: 20px;",
    );
    expect(placeParts("top-left").dock).toContain("left: 20px; top: 76px;");
  });

  it("stands over the buttons of an older specify-ai", () => {
    expect(placeParts("bottom-right", true).dock).toContain(
      "right: 20px; bottom: 88px;",
    );
  });
});
