import { describe, expect, it, vi } from "vitest";

import { createViewBar } from "./view-bar.js";

function setUp() {
  const bar = createViewBar({ onExit: vi.fn(), onBack: vi.fn() });
  const buttons = () =>
    [...bar.element.querySelectorAll("button")]
      .filter((button) => !button.hidden)
      .map((button) => button.textContent);
  const said = () => bar.element.querySelector(".view-summary")?.textContent;
  return { bar, buttons, said };
}

describe("createViewBar", () => {
  it("has no way out while a change is being made", () => {
    const { bar, buttons, said } = setUp();
    bar.setSummary("1 change");
    expect(buttons()).toEqual(["Exit"]);
    bar.setFollowing(true);
    bar.setAway(true);
    expect(buttons()).toEqual(["Go to change"]);
    expect(said()).toContain("Making a change");
    bar.setFollowing(false);
    bar.setAway(false);
    expect(buttons()).toEqual(["Exit"]);
    expect(said()).toBe("1 change");
  });

  it("says for a moment why a press did nothing", () => {
    vi.useFakeTimers();
    const { bar, said } = setUp();
    bar.setSummary("No changes yet");
    bar.notify("This link does not open here.");
    expect(said()).toBe("This link does not open here.");
    vi.runAllTimers();
    expect(said()).toBe("No changes yet");
    vi.useRealTimers();
  });
});
