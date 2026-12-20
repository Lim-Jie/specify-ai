import { describe, expect, it, vi } from "vitest";

import { FLAG_HEIGHT, FLAG_WIDTH } from "./flag.js";
import {
  computePinAnchor,
  createPinPlacementMetadata,
  getPinAnchor,
  getPinPlacementMetadata,
  getViewportAnchoringKind,
  placePin,
  POLE_ROOM,
  spreadPins,
} from "./pin-placement.js";

// A chain of stand-in elements, target first, each child of the next. The
// last one plays `document.documentElement`.
function createChain(positions: string[]) {
  const root = { parentElement: null } as unknown as Element;
  const ownerDocument = { documentElement: root };
  const elements: Element[] = [];
  let parent: Element | null = root;
  for (const position of [...positions].reverse()) {
    const element = {
      parentElement: parent,
      ownerDocument,
      dataset: { position },
    } as unknown as Element;
    elements.unshift(element);
    parent = element;
  }
  const readPosition = (element: Element) =>
    (element as unknown as { dataset: { position: string } }).dataset.position;
  return { target: elements[0] as Element, readPosition };
}

describe("computePinAnchor", () => {
  it("returns the click position as fractions of the element size", () => {
    expect(
      computePinAnchor(
        { left: 100, top: 50, width: 200, height: 100 },
        { x: 150, y: 125 },
      ),
    ).toEqual({ x: 0.25, y: 0.75 });
  });

  it("clamps a click outside the element to its edges", () => {
    expect(
      computePinAnchor(
        { left: 100, top: 50, width: 200, height: 100 },
        { x: 20, y: 400 },
      ),
    ).toEqual({ x: 0, y: 1 });
  });

  it("returns null for an element with no area", () => {
    expect(
      computePinAnchor(
        { left: 0, top: 0, width: 0, height: 20 },
        { x: 0, y: 0 },
      ),
    ).toBeNull();
  });
});

describe("getViewportAnchoringKind", () => {
  it("is normal when no ancestor is fixed or sticky", () => {
    const { target, readPosition } = createChain([
      "static",
      "relative",
      "absolute",
    ]);
    expect(getViewportAnchoringKind(target, readPosition)).toBe("normal");
  });

  it("reports the element's own fixed position", () => {
    const { target, readPosition } = createChain(["fixed", "static"]);
    expect(getViewportAnchoringKind(target, readPosition)).toBe("fixed");
  });

  it("reports a sticky ancestor", () => {
    const { target, readPosition } = createChain([
      "static",
      "relative",
      "sticky",
    ]);
    expect(getViewportAnchoringKind(target, readPosition)).toBe("sticky");
  });

  it("reports the nearest of several anchoring ancestors", () => {
    const { target, readPosition } = createChain(["static", "sticky", "fixed"]);
    expect(getViewportAnchoringKind(target, readPosition)).toBe("sticky");
  });
});

describe("createPinPlacementMetadata", () => {
  it("stores document mode with the scroll-adjusted point for a normal element", () => {
    expect(
      createPinPlacementMetadata("normal", { x: 10, y: 20 }, { x: 0, y: 300 }),
    ).toEqual({
      mode: "document",
      targetKind: "normal",
      documentPoint: { x: 10, y: 320 },
      viewportPoint: { x: 10, y: 20 },
    });
  });

  it.each(["fixed", "sticky"] as const)(
    "stores viewport mode for a %s element",
    (kind) => {
      expect(
        createPinPlacementMetadata(kind, { x: 5, y: 6 }, { x: 0, y: 100 }),
      ).toMatchObject({ mode: "viewport", targetKind: kind });
    },
  );
});

describe("reading stored metadata", () => {
  it("reads back what createPinPlacementMetadata stored", () => {
    const pinPlacement = createPinPlacementMetadata(
      "fixed",
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    );
    expect(getPinPlacementMetadata({ pinPlacement })).toEqual(pinPlacement);
  });

  it("clamps a stored pin anchor into the unit square", () => {
    expect(getPinAnchor({ pinAnchor: { x: 1.4, y: -0.2 } })).toEqual({
      x: 1,
      y: 0,
    });
  });

  it("ignores malformed metadata", () => {
    expect(getPinAnchor(null)).toBeNull();
    expect(getPinAnchor({ pinAnchor: { x: "1", y: 0 } })).toBeNull();
    expect(getPinPlacementMetadata({ pinPlacement: { mode: "page" } })).toBe(
      null,
    );
  });
});

describe("placePin", () => {
  const view = { width: 1000, height: 800, scrollX: 0, scrollY: 0 };
  const rect = { left: 100, top: 200, width: 200, height: 100 };
  const normal = () => "normal" as const;

  function onElement(
    metadata: unknown,
    target: Partial<{ rect: typeof rect; kind: "normal" | "fixed" }> = {},
    pinView = view,
  ) {
    return placePin(
      { clickX: null, clickY: null, metadata },
      {
        rect: target.rect ?? rect,
        readTargetKind: () => target.kind ?? "normal",
      },
      pinView,
    );
  }

  it("stands the flag on the stored anchor", () => {
    expect(onElement({ pinAnchor: { x: 0.5, y: 0.5 } })).toEqual({
      mode: "document",
      left: 200,
      top: 250,
      side: "right",
    });
  });

  it("uses the top right corner for a pin stored without an anchor", () => {
    expect(onElement(null)).toEqual({
      mode: "document",
      left: 300,
      top: 200,
      side: "right",
    });
  });

  it("waves to the left when it would overflow on the right", () => {
    const edge = { left: 900, top: 200, width: 100, height: 100 };
    expect(onElement({ pinAnchor: { x: 0.8, y: 0 } }, { rect: edge })).toEqual(
      expect.objectContaining({ left: 980, side: "left" }),
    );
  });

  it("waves to the right when the left has even less room", () => {
    const narrow = { ...view, width: 375 };
    const near = { left: 50, top: 200, width: 100, height: 100 };
    expect(
      onElement({ pinAnchor: { x: 0.5, y: 0 } }, { rect: near }, narrow),
    ).toEqual(expect.objectContaining({ left: 100, side: "right" }));
  });

  it.each([-300, view.width + 300])(
    "keeps the flag inside the viewport width, from %i",
    (left) => {
      const offscreen = { left, top: 200, width: 100, height: 100 };
      const pin = onElement({ pinAnchor: { x: 0, y: 0 } }, { rect: offscreen });
      expect(pin?.left).toBeGreaterThanOrEqual(POLE_ROOM);
      expect(pin?.left).toBeLessThanOrEqual(view.width - POLE_ROOM);
    },
  );

  it("moves an anchorless pin up to the element's bottom when it overflows", () => {
    const low = { left: 100, top: 805, width: 100, height: -10 };
    expect(onElement(null, { rect: low })).toEqual(
      expect.objectContaining({ top: 795 }),
    );
  });

  it("adds the scroll offset in document mode", () => {
    const scrolled = { ...view, scrollX: 10, scrollY: 500 };
    expect(onElement({ pinAnchor: { x: 0, y: 0 } }, {}, scrolled)).toEqual({
      mode: "document",
      left: 100 + 10,
      top: 200 + 500,
      side: "right",
    });
  });

  it("stays in viewport coordinates and clamps vertically for a fixed element", () => {
    const scrolled = { ...view, scrollY: 500 };
    const top = { left: 100, top: 0, width: 200, height: 40 };
    expect(
      onElement(
        { pinAnchor: { x: 0, y: 0 } },
        { rect: top, kind: "fixed" },
        scrolled,
      ),
    ).toEqual({
      mode: "viewport",
      left: 100,
      top: FLAG_HEIGHT,
      side: "right",
    });
  });

  it("keeps a flag at the very top of the page whole", () => {
    const top = { left: 100, top: -490, width: 200, height: 40 };
    const scrolled = { ...view, scrollY: 500 };
    expect(
      onElement({ pinAnchor: { x: 0, y: 0 } }, { rect: top }, scrolled),
    ).toEqual(expect.objectContaining({ top: FLAG_HEIGHT }));
  });

  it("lets a flag leave with what scrolls inside the page", () => {
    const gone = { left: 100, top: -300, width: 200, height: 40 };
    expect(onElement({ pinAnchor: { x: 0, y: 0 } }, { rect: gone })).toEqual(
      expect.objectContaining({ top: -300 }),
    );
  });

  it("prefers the stored placement over the element's current kind", () => {
    const readTargetKind = vi.fn(normal);
    const pinPlacement = { mode: "viewport", targetKind: "sticky" };
    expect(
      placePin(
        { clickX: null, clickY: null, metadata: { pinPlacement } },
        { rect, readTargetKind },
        view,
      ),
    ).toEqual(expect.objectContaining({ mode: "viewport" }));
    expect(readTargetKind).not.toHaveBeenCalled();
  });

  it("hides the pin of an element with no box", () => {
    const empty = { left: 0, top: 0, width: 0, height: 0 };
    expect(onElement(null, { rect: empty })).toBeNull();
  });

  describe("without an element", () => {
    it("hides a pin stored with selector strategies", () => {
      expect(
        placePin(
          { clickX: 10, clickY: 20, metadata: { selectors: { css: "h1" } } },
          null,
          view,
        ),
      ).toBeNull();
    });

    it("falls back to the stored document point", () => {
      const pinPlacement = {
        mode: "document",
        documentPoint: { x: 10, y: 900 },
      };
      expect(
        placePin({ clickX: 10, clickY: 20, metadata: { pinPlacement } }, null, {
          ...view,
          scrollY: 880,
        }),
      ).toEqual({ mode: "document", left: 10, top: 900, side: "right" });
    });

    it("falls back to the click coordinates", () => {
      expect(placePin({ clickX: 10, clickY: 20 }, null, view)).toEqual({
        mode: "viewport",
        left: 10,
        top: 20,
        side: "right",
      });
    });

    it("hides a pin with nothing to place it by", () => {
      expect(placePin({ clickX: null, clickY: 20 }, null, view)).toBeNull();
    });
  });
});

describe("spreadPins", () => {
  const view = { width: 1000, scrollX: 0 };
  const at = (left: number, side: "left" | "right" = "right") => ({
    mode: "document" as const,
    left,
    top: 100,
    side,
  });
  const lefts = (pins: Parameters<typeof spreadPins>[0]) =>
    spreadPins(pins, view).map((pin) => pin?.left);

  it("moves flags on the same spot apart, and leaves the others", () => {
    const [first, second, third = 0, away] = lefts([
      at(200),
      at(200),
      at(203),
      at(600),
    ]);
    expect(first).toBe(200);
    expect(second).toBeGreaterThan(200);
    expect(third).toBeGreaterThan(second ?? 0);
    expect(away).toBe(600);
  });

  it("goes no further than one step for a fraction of a pixel", () => {
    const [first = 0, second = 0] = lefts([at(227.9), at(227.9)]);
    expect(second - first).toBeCloseTo(FLAG_WIDTH + 2);
  });

  it("moves flags at the right edge to the left", () => {
    const [first, second = 0, third = 0] = lefts([
      at(980, "left"),
      at(980, "left"),
      at(980, "left"),
    ]);
    expect(first).toBe(980);
    expect(second).toBeLessThanOrEqual(980 - FLAG_WIDTH);
    expect(third).toBeLessThanOrEqual(second - FLAG_WIDTH);
  });

  it("keeps a pile at either edge inside the window", () => {
    const pile = (left: number, side: "left" | "right") =>
      lefts(Array.from({ length: 80 }, () => at(left, side)));
    expect(Math.min(...pile(980, "left").map(Number))).toBeGreaterThan(
      FLAG_WIDTH,
    );
    expect(Math.max(...pile(20, "right").map(Number))).toBeLessThan(
      view.width - FLAG_WIDTH,
    );
  });

  it("skips a pin that is not shown", () => {
    expect(spreadPins([null, at(200)], view)).toEqual([null, at(200)]);
  });
});
