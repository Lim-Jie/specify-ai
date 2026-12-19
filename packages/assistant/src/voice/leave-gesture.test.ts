import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createLeaveGesture } from "./leave-gesture.js";

const onLeave = vi.fn();
let isCovered = false;
let now = 1000;
let surface: HTMLElement;
let control: HTMLElement;
let gesture: ReturnType<typeof createLeaveGesture>;

beforeEach(() => {
  onLeave.mockReset();
  isCovered = false;
  now = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  surface = document.createElement("div");
  control = document.createElement("button");
  surface.append(control);
  document.body.append(surface);
  gesture = createLeaveGesture({
    surface,
    isControl: (target) => target === control,
    isCovered: () => isCovered,
    onLeave,
  });
  gesture.start();
});

afterEach(() => {
  gesture.stop();
  surface.remove();
  vi.restoreAllMocks();
});

function wheel(deltaY: number, after: number, target: Element = surface) {
  now += after;
  const event = new WheelEvent("wheel", { deltaY, bubbles: true });
  Object.defineProperty(event, "timeStamp", { value: now });
  target.dispatchEvent(event);
}

function press(key: string, target: Element = document.body) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

describe("createLeaveGesture", () => {
  it("leaves once the User scrolls", () => {
    wheel(30, 300);
    expect(onLeave).not.toHaveBeenCalled();
    wheel(30, 16);
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("stays through the rest of a scroll that began before", () => {
    for (let turn = 0; turn < 20; turn += 1) wheel(60, 16);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("stays when a hand only rests on the trackpad", () => {
    for (let turn = 0; turn < 20; turn += 1) wheel(5, 300);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("leaves on a click on the page, and not on a control over it", () => {
    control.click();
    wheel(100, 300, control);
    expect(onLeave).not.toHaveBeenCalled();
    surface.click();
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it.each(["Escape", "PageDown", "ArrowUp", " "])("leaves on %j", (key) => {
    press(key);
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("leaves the keys to a field, and to what covers the view", () => {
    press(" ", control);
    press("a");
    isCovered = true;
    press("Escape");
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("hears nothing after it stops", () => {
    gesture.stop();
    surface.click();
    press("Escape");
    expect(onLeave).not.toHaveBeenCalled();
  });
});
