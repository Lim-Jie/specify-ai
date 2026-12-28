// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createConnectionBars } from "./connection-bars.js";
import type { ConnectionReading } from "./connection-status.js";

const GOOD: ConnectionReading = {
  level: "good",
  text: "Your connection is good.",
  isStopped: false,
};
const FAIR: ConnectionReading = { ...GOOD, level: "fair", text: "Fair." };
const WEAK: ConnectionReading = { ...GOOD, level: "weak", text: "Weak." };
const OFFLINE: ConnectionReading = {
  level: "lost",
  text: "You are offline.",
  isStopped: true,
};
const NONE: ConnectionReading = { ...GOOD, level: "none", text: "None." };

describe("createConnectionBars", () => {
  let bars: ReturnType<typeof createConnectionBars>;
  const button = () => bars.element.querySelector("button")!;
  const tip = () => bars.element.querySelector<HTMLElement>("button span")!;
  const said = () => bars.element.querySelector("[role=status]")?.textContent;
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true });
    button().dispatchEvent(event);
  };

  beforeEach(() => {
    bars = createConnectionBars();
    document.body.replaceChildren(bars.element);
    bars.show(GOOD);
  });

  it("is named after what it shows", () => {
    expect(button().getAttribute("aria-label")).toBe(GOOD.text);
    bars.show(OFFLINE);
    expect(button().getAttribute("aria-label")).toBe(OFFLINE.text);
    expect(button().dataset.level).toBe("lost");
    expect(tip().textContent).toBe(OFFLINE.text);
  });

  it("says aloud only that it got weak, and that it came back", () => {
    const heard = [GOOD, FAIR, WEAK, FAIR, GOOD].map((reading) => {
      bars.show(reading);
      return said();
    });
    expect(heard).toEqual(["", "", WEAK.text, FAIR.text, ""]);
  });

  it("leaves what stopped the conversation to the panel's notice", () => {
    bars.show(OFFLINE);
    expect(said()).toBe("");
    bars.show(NONE);
    expect(said()).toBe("");
    bars.show(GOOD);
    expect(said()).toBe(GOOD.text);
  });

  it("explains itself on hover, on focus and on a tap", () => {
    expect(tip().hidden).toBe(true);
    button().dispatchEvent(new Event("pointerenter"));
    expect(tip().hidden).toBe(false);
    button().dispatchEvent(new Event("pointerleave"));
    expect(tip().hidden).toBe(true);
    button().click();
    button().dispatchEvent(new Event("pointerleave"));
    expect(tip().hidden).toBe(false);
    button().blur();
    expect(tip().hidden).toBe(true);
  });

  it("closes the explanation on Escape, and nothing else with it", () => {
    const onPanelKey = vi.fn();
    document.body.addEventListener("keydown", onPanelKey, { once: true });
    button().focus();
    press("Escape");
    expect(tip().hidden).toBe(true);
    expect(onPanelKey).not.toHaveBeenCalled();
    press("Escape");
    expect(onPanelKey).toHaveBeenCalledOnce();
  });
});
