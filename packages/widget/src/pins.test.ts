// @vitest-environment jsdom
import { DEFAULT_LABELS } from "@workspace/widget-core";
import type { FeedbackItem } from "@workspace/widget-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createPinLayer,
  hasOpenPin,
  hasSelection,
  numberPins,
  readPinArea,
  resolveTarget,
} from "./pins.js";

describe("numberPins", () => {
  it("numbers the pins from 1 in creation order, whatever the list order", () => {
    const numbers = numberPins([
      { id: "newest", createdAt: "2026-09-03T10:00:00.000Z" },
      { id: "oldest", createdAt: "2026-09-01T10:00:00.000Z" },
      { id: "middle", createdAt: "2026-09-02T10:00:00.000Z" },
    ]);

    expect([...numbers]).toEqual(
      expect.arrayContaining([
        ["oldest", 1],
        ["middle", 2],
        ["newest", 3],
      ]),
    );
  });

  it("keeps the list order between pins created at the same time", () => {
    const createdAt = "2026-09-01T10:00:00.000Z";
    const numbers = numberPins([
      { id: "first", createdAt },
      { id: "second", createdAt },
    ]);

    expect(numbers.get("first")).toBe(1);
    expect(numbers.get("second")).toBe(2);
  });
});

describe("hasOpenPin", () => {
  it.each([
    ["new", true],
    ["approved", true],
    ["partially_approved", true],
    ["rejected", false],
    ["in_progress", true],
    ["resolved", false],
    ["closed", false],
  ] as const)("pins a Feedback %s: %s", (status, pinned) => {
    expect(hasOpenPin({ status, selector: "#menu" } as FeedbackItem)).toBe(
      pinned,
    );
  });
});

describe("readPinArea", () => {
  const container = { left: 100, top: 50, width: 400, height: 200 };

  it("places the area at its anchor in the container's current box", () => {
    const area = readPinArea(
      {
        pinAnchor: { x: 0.25, y: 0.5 },
        selection: {
          viewport: { width: 1280, height: 720 },
          area: { left: 10, top: 10, width: 80, height: 40 },
        },
      },
      container,
    );

    expect(area).toEqual({ left: 200, top: 150, width: 80, height: 40 });
  });

  it("returns null for an element Selection", () => {
    expect(
      readPinArea(
        {
          pinAnchor: { x: 0.5, y: 0.5 },
          selection: {
            viewport: { width: 1280, height: 720 },
            element: { left: 0, top: 0, width: 10, height: 10 },
            click: { x: 5, y: 5 },
          },
        },
        container,
      ),
    ).toBeNull();
  });

  it("returns null without a pin anchor", () => {
    expect(
      readPinArea(
        { selection: { area: { left: 0, top: 0, width: 80, height: 40 } } },
        container,
      ),
    ).toBeNull();
  });
});

describe("hasSelection", () => {
  const none = { selector: null, clickX: null, clickY: null, metadata: null };

  it("is false for a Feedback about a narrated Recording", () => {
    expect(hasSelection(none)).toBe(false);
    expect(hasSelection({ ...none, metadata: { viewportWidth: 1280 } })).toBe(
      false,
    );
  });

  it("is true for an element, a click point or a transient element's strategies", () => {
    expect(hasSelection({ ...none, selector: "#submit" })).toBe(true);
    expect(hasSelection({ ...none, clickX: 0, clickY: 0 })).toBe(true);
    expect(
      hasSelection({ ...none, metadata: { selectors: { css: ".toast" } } }),
    ).toBe(true);
  });
});

/** A box at `top`, which a test moves as scrolling would. */
function placeAt(element: Element, top: number) {
  const box = { top };
  vi.spyOn(element, "getBoundingClientRect").mockImplementation(() =>
    DOMRect.fromRect({ x: 50, y: box.top, width: 100, height: 20 }),
  );
  return box;
}

function feedback(overrides: Partial<FeedbackItem>): FeedbackItem {
  return {
    id: "fb_1",
    status: "new",
    comment: "Move this up",
    pageUrl: "https://example.com/",
    clickX: null,
    clickY: null,
    selector: null,
    screenshotUrl: null,
    reviewer: { id: "rv_1", name: "Ada" },
    createdAt: "2026-09-01T10:00:00.000Z",
    ...overrides,
  };
}

const ON_ELEMENT = {
  pinAnchor: { x: 0, y: 0 },
  pinPlacement: { mode: "document", targetKind: "normal" },
};

describe("resolveTarget", () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ width: 100, height: 20 }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("finds nothing where the remembered position now holds another element", () => {
    document.body.innerHTML = `<ul><li>Banana</li><li>Cherry</li></ul>`;
    const position = "body > ul > li:nth-of-type(2)";

    const target = resolveTarget({
      selector: position,
      metadata: {
        elementDescription: 'li "Banana"',
        selectors: { nthOfType: position },
      },
    });

    expect(target).toBeNull();
  });
});

describe("createPinLayer", () => {
  function showPins() {
    const host = document.createElement("div");
    document.body.append(host);
    const layer = createPinLayer(
      document,
      host.attachShadow({ mode: "open" }),
      DEFAULT_LABELS,
      { elements: [], follow: vi.fn(), hide: vi.fn() },
      {
        element: document.createElement("div"),
        draw: vi.fn(),
        follow: vi.fn(),
        track: vi.fn(),
        hide: vi.fn(),
      },
      vi.fn(),
    );
    return layer;
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("moves a pin with its element when a box scrolls, with no event on the window", () => {
    document.body.innerHTML = `<div class="box"><p id="target">Hello</p></div>`;
    const box = placeAt(document.querySelector("#target")!, 300);
    const layer = showPins();
    layer.render([feedback({ selector: "#target", metadata: ON_ELEMENT })]);
    const pin = layer.pinOf("fb_1");
    expect(pin?.style.top).toBe("300px");
    vi.advanceTimersByTime(3000);

    box.top = 120;
    vi.advanceTimersToNextFrame();

    expect(pin?.style.top).toBe("120px");
    layer.destroy();
  });

  it("shows a pin once its element appears deep in the page", () => {
    document.body.innerHTML = `<main><section></section></main>`;
    const layer = showPins();
    layer.render([feedback({ selector: "#late", metadata: ON_ELEMENT })]);
    const pin = layer.pinOf("fb_1");
    expect(pin?.hidden).toBe(true);
    vi.advanceTimersByTime(3000);

    const late = document.createElement("p");
    late.id = "late";
    placeAt(late, 200);
    document.querySelector("section")!.append(late);
    vi.advanceTimersByTime(300);

    expect(pin?.hidden).toBe(false);
    expect(pin?.style.top).toBe("200px");
    layer.destroy();
  });
});
