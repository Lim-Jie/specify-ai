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
});
