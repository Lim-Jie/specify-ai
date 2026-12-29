// @vitest-environment jsdom
import { domToCanvas } from "modern-screenshot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSuggestions } from "./suggestion.js";
import { pick, showPage } from "./test-page.js";
import { createTrials } from "./trials.js";

vi.mock("modern-screenshot", () => ({
  createContext: vi.fn(() => Promise.resolve({})),
  destroyContext: vi.fn(),
  domToCanvas: vi.fn(),
}));

/** Where each element is, by its id. All else has no size. */
const PLACES: Record<string, DOMRect> = {
  card: DOMRect.fromRect({ x: 100, y: 100, width: 300, height: 400 }),
  name: DOMRect.fromRect({ x: 120, y: 120, width: 200, height: 30 }),
  price: DOMRect.fromRect({ x: 120, y: 200, width: 100, height: 30 }),
  badge: DOMRect.fromRect({ x: 240, y: 200, width: 80, height: 30 }),
};
/** Red, green, blue and how opaque, of the one pixel two pictures differ in. */
const UNLIKE = [9, 0, 0, 255];
const ALIKE = [0, 0, 0, 255];

type SetUp = { isPictureFocused?: boolean; difference?: number[] };

function setUp({ isPictureFocused = false, difference = UNLIKE }: SetUp = {}) {
  showPage(
    '<article id="card"><h2 id="name">Tea</h2><b id="price">4</b></article>',
  );
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
    function (this: Element) {
      return PLACES[this.id] ?? new DOMRect();
    },
  );
  // What a browser has and jsdom lacks.
  Object.assign(document, { adoptedStyleSheets: [] });
  Object.assign(Element.prototype, { getAnimations: () => [] });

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
      getImageData: () => ({ data: difference }),
    };
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    getContext as unknown as HTMLCanvasElement["getContext"],
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((onBlob) =>
    onBlob(new Blob(["picture"])),
  );

  const container = document
    .createElement("div")
    .attachShadow({ mode: "open" });
  const append = container.appendChild.bind(container);
  vi.spyOn(container, "appendChild").mockImplementation((frame) => {
    queueMicrotask(() => frame.dispatchEvent(new Event("load")));
    return append(frame);
  });

  const words: (string | null)[] = [];
  vi.mocked(domToCanvas).mockImplementation(() => {
    words.push(pick("#card").textContent);
    const canvas = document.createElement("canvas");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    return Promise.resolve(canvas);
  });

  const trials = createTrials();
  const suggestions = createSuggestions({
    container,
    trials,
    isPictureFocused: () => isPictureFocused,
  });
  return {
    trials,
    words,
    attempt: (edits: Parameters<typeof trials.try>[0]) =>
      trials.try(edits, document, (ref) => pick(`#${ref}`)),
    async picturesOf(subject: Element | null = null) {
      const suggestion = suggestions.make(document, subject);
      return {
        before: await suggestion?.before,
        after: await suggestion?.after,
      };
    },
    readDrawn: () => [...drawn.values()].filter((calls) => calls.length > 0),
  };
}

const RENAME = { kind: "text", ref: "name", text: "Green tea" } as const;

beforeEach(() => vi.spyOn(console, "warn").mockReturnValue());
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("the pictures before and after a change", () => {
  it("are of the page without it and with it, which it keeps in between", async () => {
    const { attempt, picturesOf, words } = setUp();
    attempt([RENAME]);
    const { before, after } = await picturesOf();
    expect(words).toEqual(["Tea4", "Green tea4"]);
    expect(before).toBeInstanceOf(Blob);
    expect(after).toBeInstanceOf(Blob);
    expect(pick("#card").textContent).toBe("Green tea4");
  });

  it("are drawn once, until something on them is different", async () => {
    const { trials, attempt, picturesOf, words } = setUp();
    attempt([{ kind: "style", ref: "price", styles: { color: "red" } }]);
    const pictures = await picturesOf();
    expect(await picturesOf(pick("#price"))).toEqual(pictures);
    expect(words).toHaveLength(2);

    trials.pick(pick("#price"), "color", "blue");
    await picturesOf();
    expect(words).toHaveLength(4);
  });

  it("have the whole card clear and no line on it", async () => {
    const { attempt, picturesOf, readDrawn } = setUp({
      isPictureFocused: true,
    });
    attempt([
      RENAME,
      { kind: "style", ref: "price", styles: { color: "red" } },
      { kind: "add", html: "<i>New</i>", place: "after", target: "price" },
    ]);
    await picturesOf();
    const shade = [0, 0, window.innerWidth, window.innerHeight];
    const card = [100, 100, 300, 400];
    expect(readDrawn()).toEqual([
      [shade, card],
      [shade, card],
    ]);
  });

  it("are left out, both of them, when the change is on neither", async () => {
    const { attempt, picturesOf } = setUp({ difference: ALIKE });
    attempt([RENAME]);
    expect(await picturesOf()).toEqual({ before: null, after: null });
  });

  it("are left out when nothing that changed has a size", async () => {
    const { attempt, picturesOf } = setUp();
    pick("#name").id = "";
    pick("h2").id = "empty";
    attempt([{ kind: "text", ref: "empty", text: "Green tea" }]);
    expect(await picturesOf()).toEqual({ before: null, after: null });
    expect(domToCanvas).not.toHaveBeenCalled();
  });

  it("are left out when one of them can't be drawn", async () => {
    const { attempt, picturesOf } = setUp();
    attempt([RENAME]);
    vi.mocked(domToCanvas).mockRejectedValue(new Error("Out of memory."));
    expect(await picturesOf()).toEqual({ before: null, after: null });
    expect(pick("#card").textContent).toBe("Green tea4");
  });
});
