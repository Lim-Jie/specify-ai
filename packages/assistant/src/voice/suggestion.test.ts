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

function setUp() {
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
      isPictureFocused: () => false,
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
