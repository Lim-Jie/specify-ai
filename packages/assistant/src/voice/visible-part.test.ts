// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pick, showPage } from "./test-page.js";
import { bringIntoPanels, isOnWindow, visibleBox } from "./visible-part.js";

const PLACES: Record<string, DOMRect> = {
  dialog: DOMRect.fromRect({ x: 100, y: 100, width: 600, height: 400 }),
  side: DOMRect.fromRect({ x: 500, y: 100, width: 200, height: 400 }),
  shown: DOMRect.fromRect({ x: 520, y: 450, width: 160, height: 100 }),
  below: DOMRect.fromRect({ x: 520, y: 900, width: 160, height: 100 }),
  menu: DOMRect.fromRect({ x: 650, y: 450, width: 160, height: 200 }),
  tip: DOMRect.fromRect({ x: 480, y: 480, width: 160, height: 40 }),
};

beforeEach(() => {
  showPage(`
    <div id="dialog" style="position: fixed">
      <div id="side" style="position: static; overflow: auto; overflow-y: auto">
        <p id="shown">Shown</p>
        <p id="below">Below</p>
        <div id="menu" style="position: fixed">Menu</div>
        <div id="tip" style="position: absolute">Tip</div>
      </div>
    </div>
    <p id="page">Page</p>`);
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
    function (this: Element) {
      return PLACES[this.id] ?? new DOMRect();
    },
  );
});
afterEach(() => vi.restoreAllMocks());

describe("visibleBox", () => {
  it("is what the box around an element lets through", () => {
    expect(visibleBox(pick("#shown"))).toEqual({
      left: 520,
      top: 450,
      width: 160,
      height: 50,
    });
    expect(visibleBox(pick("#below"))).toBeNull();
  });

  it("is all of what the box around it does not hold", () => {
    expect(visibleBox(pick("#menu"))).toMatchObject({
      width: 160,
      height: 200,
    });
    expect(visibleBox(pick("#tip"))).toMatchObject({ left: 480, width: 160 });
  });
});

describe("isOnWindow", () => {
  it("tells what stays when the page is scrolled", () => {
    expect(isOnWindow(pick("#shown"))).toBe(true);
    expect(isOnWindow(pick("#page"))).toBe(false);
  });
});

describe("bringIntoPanels", () => {
  function watchScroll() {
    const scrollBy = vi.fn();
    Object.assign(Element.prototype, { scrollBy });
    Object.defineProperty(pick("#side"), "clientHeight", { value: 400 });
    Object.defineProperty(pick("#side"), "clientWidth", { value: 200 });
    return scrollBy;
  }

  it("scrolls the column of a dialog to what changed in it", () => {
    const scrollBy = watchScroll();
    bringIntoPanels([pick("#below")], null);
    expect(scrollBy.mock.calls).toEqual([[{ top: 650, behavior: "instant" }]]);
    expect(scrollBy.mock.contexts).toEqual([pick("#side")]);
  });

  it("shows the change when there is no room for the subject too", () => {
    const scrollBy = watchScroll();
    bringIntoPanels([pick("#below")], pick("#shown"));
    expect(scrollBy.mock.calls).toEqual([[{ top: 650, behavior: "instant" }]]);
  });

  it("leaves a column alone for what is not held by it", () => {
    const scrollBy = watchScroll();
    bringIntoPanels([pick("#menu")], null);
    expect(scrollBy).not.toHaveBeenCalled();
  });
});
