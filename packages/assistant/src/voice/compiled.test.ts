// @vitest-environment jsdom
import type { FeedbackItem } from "@workspace/widget-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCompiled } from "./compiled.js";
import { pick, showPage } from "./test-page.js";
import { createTrials } from "./trials.js";
import type { View } from "./view.js";

const PAGE = `<h1 id="title">Bowls</h1><p id="intro">Every day</p>`;

function comment(id: string, minute: number, overrides = {}): FeedbackItem {
  return {
    id,
    status: "new",
    comment: `Change ${id}\n\nAs said.`,
    pageUrl: window.location.href,
    selector: "#title",
    clickX: 1,
    clickY: 1,
    screenshotUrl: null,
    reviewer: { id: "r", name: "Ada" },
    createdAt: `2026-12-20T10:0${minute}:00.000Z`,
    metadata: null,
    suggestedChanges: [
      {
        kind: "text",
        selector: "#title",
        label: "heading",
        property: null,
        before: "Bowls",
        after: `Bowls ${id}`,
      },
    ],
    ...overrides,
  } as FeedbackItem;
}

describe("createCompiled", () => {
  let items: FeedbackItem[];
  let trials: ReturnType<typeof createTrials>;
  let compiled: ReturnType<typeof createCompiled>;
  const title = () => pick("#title").textContent;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.restoreAllMocks();
    showPage(PAGE);
    trials = createTrials();
    compiled = createCompiled({
      view: { loaded: document } as View,
      trials,
      items: () => items,
    });
  });
  afterEach(() => {
    compiled.destroy();
    vi.useRealTimers();
  });

  it("shows every open comment of the page at once, in the order they came", () => {
    items = [
      comment("b", 2, { metadata: { madeOn: ["a"] } }),
      comment("a", 1),
      comment("elsewhere", 3, { pageUrl: "http://localhost:3000/shop" }),
    ];
    compiled.setShown(true);
    expect(title()).toBe("Bowls b");
    expect(compiled.titles).toEqual(["Change a", "Change b"]);
    expect(compiled.flagged).toMatchObject([
      { number: 1, item: { id: "a" }, target: pick("#title") },
      { number: 2, item: { id: "b" } },
    ]);
  });

  it("takes out a comment that is done on the board, and then all", () => {
    items = [comment("a", 1), comment("b", 2)];
    compiled.setShown(true);
    expect(compiled.replaced).toBe(1);
    expect(compiled.titles).toEqual(["Change b"]);
    items = [comment("a", 1), comment("b", 2, { status: "resolved" })];
    vi.advanceTimersByTime(200);
    expect(title()).toBe("Bowls a");
    compiled.setShown(false);
    expect(title()).toBe("Bowls");
  });

  it("takes the change of a rejected comment out and keeps its flag", () => {
    items = [comment("a", 1, { status: "approved" }), comment("b", 2)];
    compiled.setShown(true);
    expect(title()).toBe("Bowls b");
    items = [
      comment("a", 1, { status: "approved" }),
      comment("b", 2, { status: "rejected" }),
    ];
    vi.advanceTimersByTime(200);
    expect(title()).toBe("Bowls a");
    expect(compiled.replaced).toBe(0);
    expect(compiled.titles).toEqual(["Change a"]);
    expect(compiled.flagged.map(({ item }) => item.id)).toEqual(["a", "b"]);
  });

  it("goes on showing what was just sent while the list is read again", () => {
    items = [];
    compiled.setShown(true);
    trials.try(
      [{ kind: "text", ref: "title", text: "Bowls new" }],
      document,
      () => pick("#title"),
    );
    compiled.keep("new");
    vi.advanceTimersByTime(1000);
    expect(title()).toBe("Bowls new");
    items = [comment("new", 1)];
    vi.advanceTimersByTime(200);
    items = [];
    vi.advanceTimersByTime(200);
    expect(title()).toBe("Bowls");
  });

  it("catches up with an element that comes late", () => {
    const { outerHTML } = pick("#title");
    pick("#title").remove();
    items = [comment("a", 1)];
    compiled.setShown(true);
    expect(compiled.flagged[0]?.target).toBeNull();
    document.body.insertAdjacentHTML("afterbegin", outerHTML);
    vi.advanceTimersByTime(200);
    expect(title()).toBe("Bowls a");
    expect(compiled.flagged[0]?.target).toBe(pick("#title"));
  });

  it("does it again when the site draws a part anew, but not for ever", () => {
    items = [comment("a", 1)];
    compiled.setShown(true);
    const said = Array.from({ length: 8 }, () => {
      pick("#title").outerHTML = `<h1 id="title">Bowls</h1>`;
      vi.advanceTimersByTime(200);
      return title();
    });
    expect(said.filter((text) => text === "Bowls a")).toHaveLength(5);
    expect(said.at(-1)).toBe("Bowls");
  });

  it("waits on a Next.js page until React has taken the element over", () => {
    vi.stubGlobal("__next_f", []);
    items = [comment("a", 1)];
    compiled.setShown(true);
    expect(title()).toBe("Bowls");
    Object.assign(pick("#title"), { __reactFiber$x: {} });
    vi.advanceTimersByTime(200);
    expect(title()).toBe("Bowls a");
    vi.unstubAllGlobals();
  });

  it("leaves the page as the site knows it before another one opens", () => {
    items = [comment("a", 1)];
    compiled.setShown(true);
    compiled.leave();
    vi.advanceTimersByTime(1000);
    expect(title()).toBe("Bowls");
    compiled.stay();
    expect(title()).toBe("Bowls a");
  });

  it("makes way for a press and is back in the next frame", () => {
    items = [comment("a", 1)];
    compiled.setShown(true);
    compiled.makeWay(pick("#intro"));
    expect(title()).toBe("Bowls");
    vi.advanceTimersByTime(20);
    expect(title()).toBe("Bowls a");
  });

  it("lets go of no words that were just selected in a change", () => {
    items = [comment("a", 1)];
    compiled.setShown(true);
    document.getSelection()?.selectAllChildren(pick("#title"));
    compiled.makeWay(pick("#title"));
    expect(title()).toBe("Bowls a");
    expect(document.getSelection()?.toString()).toBe("Bowls a");
    document.getSelection()?.removeAllRanges();
  });

  it("comes back after every press that draws a part anew", () => {
    items = [comment("a", 1)];
    compiled.setShown(true);
    for (let press = 0; press < 8; press += 1) {
      compiled.makeWay(pick("#intro"));
      vi.advanceTimersByTime(20);
      pick("#title").outerHTML = `<h1 id="title">Bowls</h1>`;
      vi.advanceTimersByTime(200);
      expect(title()).toBe("Bowls a");
    }
  });

  it("does it again when the same page is loaded once more", () => {
    items = [comment("a", 1)];
    const view = { loaded: document };
    const copy = createCompiled({
      view: view as View,
      trials,
      items: () => items,
    });
    copy.setShown(true);
    view.loaded = new DOMParser().parseFromString(PAGE, "text/html");
    vi.advanceTimersByTime(200);
    expect(view.loaded.querySelector("#title")?.textContent).toBe("Bowls a");
    copy.destroy();
  });
});
