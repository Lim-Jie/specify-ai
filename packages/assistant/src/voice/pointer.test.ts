import { afterEach, describe, expect, it, vi } from "vitest";

import { createElement } from "../dom.js";
import { ARROW_ROOM, createPointer, pointOn } from "./pointer.js";

const FRAME_MS = 16;
const ROOM = { width: 1000, height: 600 };
const BUTTON = { left: 100, top: 200, width: 120, height: 40 };
/** Half of it is under the lower edge of the window, on its right side. */
const CUT_OFF = { left: 700, top: 500, width: 400, height: 300 };

type Box = typeof BUTTON;

function readPlace(element: Element | null) {
  const { transform } = (element as HTMLElement).style;
  const [, x, y] = /translate\((.+?)px, (.+?)px\)/.exec(transform) ?? [];
  return { x: Number(x), y: Number(y) };
}

function startPointer() {
  const pointer = createPointer();
  const part = (name: string) =>
    pointer.element.querySelector<HTMLElement>(`.target-${name}`)!;
  let now = 0;
  return {
    element: pointer.element,
    outline: part("outline"),
    name: part("name"),
    arrow: part("arrow"),
    point(box: Box | null, subject: Element | null, ms: number) {
      for (let passed = 0; passed < ms; passed += FRAME_MS) {
        now += FRAME_MS;
        pointer.draw(
          { at: box && pointOn(box), box, subject, label: "Buy", ...ROOM },
          now,
        );
      }
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("pointOn", () => {
  it("is the centre of a tall element", () => {
    expect(pointOn({ left: 10, top: 20, width: 200, height: 300 })).toEqual({
      x: 110,
      y: 170,
    });
  });

  it("is near the lower edge of a low one, never past its middle", () => {
    expect(pointOn(BUTTON)).toEqual({ x: 160, y: 230 });
    expect(pointOn({ ...BUTTON, height: 12 })).toEqual({ x: 160, y: 206 });
  });
});

describe("createPointer", () => {
  it("is hidden until it has somewhere to go, and again afterwards", () => {
    const { element, point } = startPointer();
    point(null, null, 100);
    expect(element.hidden).toBe(true);

    point(BUTTON, createElement("button"), 100);
    expect(element.hidden).toBe(false);

    point(null, null, 1000);
    expect(element.hidden).toBe(true);
  });

  it("takes hold of an element once the arrow is there", () => {
    const { outline, name, arrow, point } = startPointer();
    point(BUTTON, createElement("button"), 100);
    expect(Number(outline.style.opacity)).toBe(0);

    point(BUTTON, createElement("button"), 1000);
    expect(readPlace(arrow)).toEqual(pointOn(BUTTON));
    expect(outline.style.opacity).toBe("1");
    expect(name.textContent).toBe("Buy");
    expect(readPlace(outline).x).toBeLessThan(BUTTON.left);
  });

  it("reaches the next element in about half a second", () => {
    const { arrow, point } = startPointer();
    point(BUTTON, createElement("button"), 1000);
    const next = createElement("section");
    const goal = pointOn(CUT_OFF);
    point(CUT_OFF, next, 100);
    expect(goal.x - readPlace(arrow).x).toBeGreaterThan(100);
    point(CUT_OFF, next, 400);
    expect(goal.x - readPlace(arrow).x).toBeLessThan(6);
  });

  it("moves along at once with an element that scrolls", () => {
    const { outline, arrow, point } = startPointer();
    const button = createElement("button");
    point(BUTTON, button, 1000);
    const before = readPlace(outline);

    const scrolled = { ...BUTTON, top: BUTTON.top - 90 };
    point(scrolled, button, FRAME_MS);
    expect(readPlace(arrow)).toEqual(pointOn(scrolled));
    expect(readPlace(outline)).toEqual({ x: before.x, y: before.y - 90 });
  });

  it("keeps the outline and the name inside the window", () => {
    const { outline, name, point } = startPointer();
    point(CUT_OFF, createElement("section"), 1000);
    const { x, y } = readPlace(outline);
    expect(x + parseFloat(outline.style.width)).toBeLessThan(ROOM.width);
    expect(y + parseFloat(outline.style.height)).toBeLessThan(ROOM.height);
    // On the right side it ends where the outline does.
    expect(readPlace(name).x).toBeLessThan(ROOM.width);
    expect(name.style.transform).toContain("translateX(-100%)");
  });

  it("puts the name under the arrow of an element at the very top", () => {
    const { name, point } = startPointer();
    const atTop = { ...BUTTON, top: 4 };
    point(atTop, createElement("button"), 1000);
    expect(readPlace(name).y).toBe(atTop.top + atTop.height + ARROW_ROOM);
  });

  it("does not hold an element that is out of sight", () => {
    const { outline, point } = startPointer();
    const button = createElement("button");
    point(BUTTON, button, 1000);
    point({ ...BUTTON, top: -300 }, button, 1000);
    expect(outline.style.opacity).toBe("0");
  });

  it("jumps for a User who asked for less motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { element, outline, arrow, point } = startPointer();
    point(BUTTON, createElement("button"), FRAME_MS);
    expect(readPlace(arrow)).toEqual(pointOn(BUTTON));
    expect(outline.style.opacity).toBe("1");

    point(CUT_OFF, createElement("section"), FRAME_MS);
    expect(readPlace(arrow)).toEqual(pointOn(CUT_OFF));
    expect(outline.style.opacity).toBe("1");

    point(null, null, FRAME_MS);
    expect(element.hidden).toBe(true);
  });
});
