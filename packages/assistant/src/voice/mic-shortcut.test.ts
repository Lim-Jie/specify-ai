import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMicShortcut, nameMicShortcut } from "./mic-shortcut.js";

const SYSTEMS = {
  Mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
  iPhone: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)",
  Windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
  Linux: "Mozilla/5.0 (X11; Linux x86_64)",
};

function use(system: keyof typeof SYSTEMS) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(SYSTEMS[system]);
}

describe("createMicShortcut", () => {
  const onPress = vi.fn();
  const onSiteKey = vi.fn();
  let isInReach: boolean;
  let listening: AbortController;

  function press(init: KeyboardEventInit, target: EventTarget = document.body) {
    const event = new KeyboardEvent("keydown", {
      key: "d",
      code: "KeyD",
      bubbles: true,
      cancelable: true,
      composed: true,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  }
  /** Whether the site and the browser have the key as if we were not there. */
  function isLeftAlone(event: KeyboardEvent) {
    return onSiteKey.mock.calls.length === 1 && !event.defaultPrevented;
  }

  beforeEach(() => {
    isInReach = true;
    listening = new AbortController();
    const { signal } = listening;
    const onKey = createMicShortcut({ isInReach: () => isInReach, onPress });
    window.addEventListener("keydown", onKey, { capture: true, signal });
    document.addEventListener("keydown", onSiteKey, { signal });
    use("Windows");
  });
  afterEach(() => {
    listening.abort();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    document.body.replaceChildren();
  });

  it.each([
    ["Mac", { metaKey: true }, "⌘D", "Meta+D"],
    ["iPhone", { metaKey: true }, "⌘D", "Meta+D"],
    ["Windows", { ctrlKey: true }, "Ctrl+D", "Control+D"],
    ["Linux", { ctrlKey: true }, "Ctrl+D", "Control+D"],
  ] as const)("is the key it names on %s", (system, held, text, aria) => {
    use(system);
    expect(nameMicShortcut()).toEqual({ text, aria });
    const event = press(held);
    expect(onPress).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
    expect(onSiteKey).not.toHaveBeenCalled();
  });

  it.each([
    ["Mac", { ctrlKey: true }],
    ["Mac", { metaKey: true, ctrlKey: true }],
    ["Windows", { metaKey: true }],
    ["Windows", {}],
    ["Windows", { ctrlKey: true, shiftKey: true }],
    ["Windows", { ctrlKey: true, altKey: true }],
    ["Windows", { ctrlKey: true, isComposing: true }],
    ["Windows", { ctrlKey: true, key: "s", code: "KeyS" }],
    // The key of a Dvorak keyboard that is D on others.
    ["Windows", { ctrlKey: true, key: "e", code: "KeyD" }],
  ] as const)("leaves other keys alone: %s %o", (system, init) => {
    use(system);
    expect(isLeftAlone(press(init))).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });

  it.each([
    ["with Caps Lock", { key: "D" }],
    ["on a Dvorak keyboard", { key: "d", code: "KeyH" }],
    ["on a Greek keyboard", { key: "δ" }],
  ])("is found %s", (_where, init) => {
    press({ ctrlKey: true, ...init });
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("leaves the key alone while the button cannot be pressed", () => {
    isInReach = false;
    expect(isLeftAlone(press({ ctrlKey: true }))).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("switches once while the key is held down, and keeps the bookmark away", () => {
    press({ ctrlKey: true });
    const again = press({ ctrlKey: true, repeat: true });
    expect(onPress).toHaveBeenCalledOnce();
    expect(again.defaultPrevented).toBe(true);
  });

  it("does nothing on top of what the site did with the key before", () => {
    const event = new KeyboardEvent("keydown", {
      key: "d",
      ctrlKey: true,
      cancelable: true,
    });
    event.preventDefault();
    createMicShortcut({ isInReach: () => true, onPress })(event);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("works from a field, on the page and in the widget", () => {
    const field = document.createElement("input");
    const host = document.createElement("div");
    const own = document.createElement("input");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.append(own);
    shadow.addEventListener("keydown", (event) => event.stopPropagation());
    document.body.append(field, host);
    press({ ctrlKey: true }, field);
    press({ ctrlKey: true }, own);
    expect(onPress).toHaveBeenCalledTimes(2);
  });
});
