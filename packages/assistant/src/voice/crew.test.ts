import { describe, expect, it, vi } from "vitest";

import { createCrew } from "./crew.js";

// The canvas of a ball needs neither here.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

describe("createCrew", () => {
  it("has the Consultant on the stage until the Developer works", () => {
    const crew = createCrew();
    const stage = document.createElement("div");
    document.body.append(crew.element, stage);
    crew.setStage(stage);
    const waiting = () =>
      [...crew.element.querySelectorAll(".crew-member")].map(
        (member) => member.querySelector(".ball") !== null,
      );

    expect(crew.activeName).toBe("Consultant");
    expect(waiting()).toEqual([false, true]);
    crew.setActive("developer");
    expect(crew.activeName).toBe("Developer");
    expect(waiting()).toEqual([true, false]);
    expect(stage.querySelectorAll(".ball")).toHaveLength(1);
    crew.setActive("consultant");
    expect(waiting()).toEqual([false, true]);
    crew.destroy();
  });
});
