// @vitest-environment jsdom
import { domToCanvas } from "modern-screenshot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSuggestions } from "./suggestion.js";
import { pick, showPage } from "./test-page.js";
import { createTrials } from "./trials.js";

vi.mock("modern-screenshot", () => ({
  createContext: vi.fn(() => Promise.resolve({})),
  destroyContext: vi.fn(),
  domToCanvas: vi.fn(() => Promise.resolve(document.createElement("canvas"))),
}));

function setUp({ isPictureFocused = false } = {}) {
  showPage('<main><h2 id="first">One</h2><h2 id="late">Two</h2></main>');
  // What the capture asks of a browser and jsdom lacks.
  Object.assign(document, { adoptedStyleSheets: [] });
  const container = document
    .createElement("div")
    .attachShadow({ mode: "open" });
  const append = container.appendChild.bind(container);
  vi.spyOn(container, "appendChild").mockImplementation((frame) => {
    queueMicrotask(() => frame.dispatchEvent(new Event("load")));
    return append(frame);
  });
  const trials = createTrials();
  return {
    trials,
    suggestions: createSuggestions({
      container,
      trials,
      isPictureFocused: () => isPictureFocused,
    }),
  };
}

const scrollTo = (top: number) => {
  document.documentElement.scrollTop = top;
};

beforeEach(() => scrollTo(0));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("the picture of the page before a change", () => {
  it("is taken again once another part was scrolled to", async () => {
    const { suggestions } = setUp();
    await suggestions.prepare(document);
    await suggestions.prepare(document);
    const taken = vi.mocked(domToCanvas).mock.calls.length;
    scrollTo(600);
    await suggestions.prepare(document);
    expect(taken).toBe(1);
    expect(domToCanvas).toHaveBeenCalledTimes(2);
  });

  it("stays the one before the first change while one is on show", async () => {
    const { suggestions, trials } = setUp();
    await suggestions.prepare(document);
    trials.try([{ kind: "text", ref: "first", text: "Uno" }], document, () =>
      pick("#first"),
    );
    scrollTo(600);
    await suggestions.prepare(document);
    expect(domToCanvas).toHaveBeenCalledTimes(1);
  });
});

describe("the pictures before and after many changes in one card", () => {
  const PLACES: Record<string, DOMRect> = {
    card: DOMRect.fromRect({ x: 100, y: 100, width: 300, height: 400 }),
    name: DOMRect.fromRect({ x: 120, y: 120, width: 200, height: 30 }),
    price: DOMRect.fromRect({ x: 120, y: 200, width: 100, height: 30 }),
    badge: DOMRect.fromRect({ x: 240, y: 200, width: 80, height: 30 }),
  };

  /** Follows what is drawn on each canvas, as jsdom draws nothing. */
  function watchCanvases() {
    const drawn = new Map<HTMLCanvasElement, unknown[][]>();
    const getContext = function (this: HTMLCanvasElement) {
      const calls = drawn.get(this) ?? [];
      drawn.set(this, calls);
      const note = (...call: unknown[]) => void calls.push(call.slice(-4));
      return {
        fillRect: note,
        drawImage: (...call: unknown[]) => {
          if (call.length === 9) note(...call);
        },
      };
    };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      getContext as unknown as HTMLCanvasElement["getContext"],
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (onBlob) => onBlob(new Blob(["picture"])),
    );
    return () => [...drawn.values()].filter((calls) => calls.length > 0);
  }

  it("have the whole card clear and no line on it", async () => {
    const { suggestions, trials } = setUp({ isPictureFocused: true });
    document.body.innerHTML =
      '<article id="card"><h2 id="name">Tea</h2><b id="price">4</b></article>';
    Object.defineProperty(document.body, "scrollHeight", {
      configurable: true,
      value: window.innerHeight,
    });
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
      function (this: Element) {
        return PLACES[this.id] ?? new DOMRect();
      },
    );
    vi.mocked(domToCanvas).mockImplementation(() => {
      const canvas = document.createElement("canvas");
      canvas.width = window.innerWidth;
      return Promise.resolve(canvas);
    });
    const readDrawn = watchCanvases();

    await suggestions.prepare(document);
    trials.try(
      [
        { kind: "text", ref: "name", text: "Green tea" },
        { kind: "style", ref: "price", styles: { color: "red" } },
        {
          kind: "add",
          html: '<i id="badge">New</i>',
          place: "after",
          target: "price",
        },
      ],
      document,
      (ref) => pick(`#${ref}`),
    );
    const suggestion = suggestions.make(document, null);
    await Promise.all([suggestion?.before, suggestion?.after]);

    const shade = [0, 0, window.innerWidth, window.innerHeight];
    const card = [100, 100, 300, 400];
    expect(readDrawn()).toEqual([
      [shade, card],
      [shade, card],
    ]);
  });
});
