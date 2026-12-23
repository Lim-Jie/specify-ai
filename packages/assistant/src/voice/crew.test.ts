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
        (member) =>
          member.querySelector(".ball") !== null &&
          !(member as HTMLElement).hidden,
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

  it("makes room for the one that comes back before the next one leaves", () => {
    vi.useFakeTimers();
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Object.assign(Element.prototype, { animate });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 30, 30),
    );
    const crew = createCrew();
    const stage = document.createElement("div");
    document.body.append(crew.element, stage);
    crew.setStage(stage);
    const shown = () =>
      crew.element.querySelectorAll(".crew-member:not([hidden]) .ball").length;

    crew.setActive("developer");
    expect(shown()).toBe(2);
    expect(stage.childElementCount).toBe(0);
    vi.runOnlyPendingTimers();
    expect(shown()).toBe(1);
    expect(stage.childElementCount).toBe(1);

    // Back again before the first move is over: only the last one counts.
    crew.setActive("consultant");
    crew.setActive("developer");
    vi.runOnlyPendingTimers();
    expect(stage.childElementCount).toBe(1);
    expect(shown()).toBe(1);
    crew.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
});
