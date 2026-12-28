// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBrowse } from "./browse.js";
import { spotOf } from "./page-spot.js";
import { pick, showPage } from "./test-page.js";
import { createView } from "./view.js";
import type { View } from "./view.js";

vi.mock("./view.js", () => ({ createView: vi.fn(), ROUTER_PATIENCE_MS: 1000 }));

const row = (name: string) => `<li><button>${name}</button></li>`;
const PAGE = `<ul id="rows">${row("First")}${row("Second")}</ul>`;

describe("createBrowse", () => {
  const pressAgain = vi.fn();
  const notify = vi.fn();
  let browse: ReturnType<typeof createBrowse>;
  const button = (at: number) => pick(`li:nth-child(${at}) button`);

  /** What the User pressed on the assistant's own copy. */
  function pressed(element: Element) {
    return {
      spot: spotOf(element, window.location.href),
      text: element.textContent,
      top: 0,
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.restoreAllMocks();
    pressAgain.mockReset();
    notify.mockReset();
    showPage(PAGE);
    Element.prototype.scrollTo = vi.fn();
    const view: Partial<View> = {
      loaded: document,
      layer: document.createElement("div"),
      ready: Promise.resolve(),
      bar: { notify } as unknown as View["bar"],
      pressAgain,
      setSpectating: vi.fn(),
      destroy: vi.fn(),
    };
    vi.mocked(createView).mockReturnValue(view as View);
    const container = document.createElement("div").attachShadow({
      mode: "open",
    });
    browse = createBrowse({
      container,
      url: window.location.href,
      items: () => [],
      openComment: vi.fn(),
      onExit: vi.fn(),
      onBack: vi.fn(),
      onKey: vi.fn(),
    });
  });
  afterEach(() => {
    browse.destroy();
    vi.useRealTimers();
  });

  it("presses the same button again", async () => {
    await browse.press(pressed(button(2)));
    expect(pressAgain).toHaveBeenCalledExactlyOnceWith(button(2));
    expect(notify).not.toHaveBeenCalled();
  });

  it("waits for a button that the page brings in late", async () => {
    const second = pressed(button(2));
    pick("li:nth-child(2)").remove();
    const pressing = browse.press(second);
    await vi.advanceTimersByTimeAsync(300);
    expect(pressAgain).not.toHaveBeenCalled();
    pick("#rows").insertAdjacentHTML("beforeend", row("Second"));
    await vi.advanceTimersByTimeAsync(300);
    await pressing;
    expect(pressAgain).toHaveBeenCalledExactlyOnceWith(button(2));
  });

  it("presses nothing else that has taken its place, and says so", async () => {
    const second = pressed(button(2));
    button(2).textContent = "Delete";
    const pressing = browse.press(second);
    await vi.advanceTimersByTimeAsync(6000);
    await pressing;
    expect(pressAgain).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      "The page opened again. Press once more.",
    );
  });

  it("lets it go once the User has closed that copy", async () => {
    const second = pressed(button(2));
    pick("li:nth-child(2)").remove();
    const pressing = browse.press(second);
    browse.destroy();
    await vi.advanceTimersByTimeAsync(6000);
    await pressing;
    expect(pressAgain).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
