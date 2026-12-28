import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPanel } from "./panel.js";

// The canvas of a ball needs neither here.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

describe("createPanel", () => {
  let panel: ReturnType<typeof createPanel>;
  const read = (selector: string) =>
    panel.element.querySelector(selector)?.textContent;
  const offline = {
    level: "lost",
    text: "You are offline.",
    isStopped: true,
  } as const;

  beforeEach(() => {
    const press = vi.fn();
    panel = createPanel(
      { userName: "Mei", grows: "up" },
      {
        onCollapse: press,
        onInterrupt: press,
        onMute: press,
        onLog: press,
        onEnd: press,
      },
    );
    document.body.replaceChildren(panel.element);
  });
  afterEach(() => panel.destroy());

  it("does not say that it listens to somebody whose connection is cut", () => {
    panel.setState("listening");
    panel.setMicrophone("on");
    panel.setThinking("developer");
    panel.setConnection(offline);
    expect(read(".state")).toBe("Reconnecting");
    panel.setState("offline");
    expect(read(".state")).toBe("Not connected");
  });

  it("says why the conversation stopped, and keeps the button to try again", () => {
    const run = vi.fn();
    panel.setNotice("connection", {
      text: "The assistant could not start.",
      action: { icon: "retry", label: "Try again", run },
    });
    panel.setNotice("network", { text: offline.text });
    expect(read(".notice")).toBe(offline.text);
    panel.element.querySelector<HTMLElement>(".notice button")?.click();
    expect(run).toHaveBeenCalledOnce();
    panel.setNotice("network", null);
    expect(read(".notice")).toBe("The assistant could not start.");
  });

  it("does not have the same reason read aloud again", () => {
    panel.setNotice("network", { text: offline.text });
    const written = panel.element.querySelector(".notice span")?.firstChild;
    panel.setNotice("connection", {
      text: "The assistant could not start.",
      action: { icon: "retry", label: "Try again", run: vi.fn() },
    });
    const button = panel.element.querySelector(".notice button");
    panel.setNotice("network", { text: offline.text });
    expect(panel.element.querySelector(".notice button")).toBe(button);
    panel.setNotice("connection", null);
    expect(panel.element.querySelector(".notice button")).toBeNull();
    expect(written?.isConnected).toBe(true);
  });

  describe("the bars of a good connection", () => {
    const good = { level: "good", text: "Good.", isStopped: false } as const;
    const isGreen = () =>
      panel.element.querySelector(".connection button")?.matches("[data-live]");

    beforeEach(() => {
      panel.setState("listening");
      panel.setConnection(good);
    });

    it("are green while the conversation runs", () => {
      expect(isGreen()).toBe(true);
    });

    it.each(["reconnecting", "offline"] as const)(
      "are not green as soon as it is %s",
      (state) => {
        panel.setState(state);
        expect(isGreen()).toBe(false);
        panel.setState("speaking");
        expect(isGreen()).toBe(true);
      },
    );

    it("are not green while the assistant is gone", () => {
      panel.setConnection({ ...good, isStopped: true });
      expect(isGreen()).toBe(false);
    });
  });

  describe("the microphone's shortcut", () => {
    const mute = () =>
      panel.element.querySelector<HTMLElement>('[aria-label="Mute"]')!;
    const hint = () => panel.element.querySelector<HTMLElement>(".mic-hint")!;

    it("is always named by the button", () => {
      expect(mute().getAttribute("aria-keyshortcuts")).toBe("Control+D");
      expect(hint().hidden).toBe(true);
    });

    it("is shown for a moment", () => {
      vi.useFakeTimers();
      panel.hintShortcut();
      expect(hint().hidden).toBe(false);
      expect(hint().textContent).toBe("Ctrl+D mutes and unmutes.");
      vi.runAllTimers();
      expect(hint().hidden).toBe(true);
      vi.useRealTimers();
    });

    it("is in reach while nothing lies over the button", () => {
      const over = document.createElement("div");
      let top: Element | null = mute().querySelector("path");
      Object.assign(document, { elementFromPoint: () => top });
      expect(panel.isMuteInReach()).toBe(true);
      top = over;
      expect(panel.isMuteInReach()).toBe(false);
      top = null;
      expect(panel.isMuteInReach()).toBe(false);
      Reflect.deleteProperty(document, "elementFromPoint");
    });
  });
});
