// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pick, showPage } from "./test-page.js";
import { createTrials } from "./trials.js";

const PAGE = `
  <nav><a id="shop" href="/shop">Shop</a><a id="about" href="/about">About</a><a id="cart" href="/cart">Cart</a></nav>
  <h1 id="title" style="color: rgb(0, 0, 0)">Stoneware <em>every day</em></h1>
  <section id="many"><p>One</p><p>Two</p></section>`;

const find = (ref: string) => pick(`#${ref}`);
const html = () => document.body.innerHTML;

describe("createTrials", () => {
  let trials: ReturnType<typeof createTrials>;
  let original: string;
  const attempt = (...edits: Parameters<typeof trials.try>[0][]) =>
    edits.forEach((edit) => trials.try(edit, document, find));

  beforeEach(() => {
    vi.restoreAllMocks();
    showPage(PAGE);
    original = html();
    trials = createTrials();
  });

  it("lists a look with its exact values", () => {
    attempt([{ kind: "style", ref: "title", styles: { color: "#14532d" } }]);
    expect(trials.list(document)).toEqual([
      {
        kind: "style",
        property: "color",
        selector: "#title",
        label: 'heading 1 "Stoneware every day"',
        before: "#000000",
        after: "#14532D",
      },
    ]);
  });

  it("tells one change for a look changed twice, and none once it is back", () => {
    attempt([{ kind: "style", ref: "title", styles: { color: "red" } }]);
    attempt([{ kind: "style", ref: "title", styles: { color: "blue" } }]);
    expect(trials.list(document)).toMatchObject([
      { before: "#000000", after: "#0000FF" },
    ]);
    attempt([{ kind: "style", ref: "title", styles: { color: "#000" } }]);
    expect(trials.list(document)).toEqual([]);
  });

  it("changes words, moves, hides and adds, and takes all of it back", () => {
    attempt(
      [{ kind: "text", ref: "title", text: "Bowls" }],
      [{ kind: "move", ref: "cart", place: "before", target: "shop" }],
      [{ kind: "hide", ref: "about" }],
      [
        {
          kind: "add",
          place: "after",
          target: "shop",
          html: "<button>Search</button>",
        },
      ],
    );
    expect(pick("h1").textContent).toBe("Bowls");
    expect(pick("nav").textContent).toBe("CartShopSearchAbout");
    expect(trials.list(document)).toMatchObject([
      { kind: "text", before: "Stoneware every day", after: "Bowls" },
      {
        kind: "move",
        before: 'After link "About"',
        after: 'Before link "Shop"',
      },
      { kind: "hide", selector: "#about" },
      { kind: "add", before: null, selector: "#shop" },
    ]);
    trials.undo("all");
    expect(html().replaceAll(' style=""', "")).toBe(original);
  });

  it("does all edits of a call or none", () => {
    expect(() =>
      attempt([
        { kind: "text", ref: "shop", text: "Store" },
        { kind: "text", ref: "many", text: "Both" },
      ]),
    ).toThrow("several texts");
    expect(html()).toBe(original);
  });

  it("refuses a value the browser does not know, also for a look that was changed", () => {
    attempt([{ kind: "style", ref: "title", styles: { color: "red" } }]);
    expect(() =>
      attempt([{ kind: "style", ref: "title", styles: { color: "redish" } }]),
    ).toThrow('"redish" is not a value for color');
    expect(trials.list(document)).toMatchObject([{ after: "#FF0000" }]);
  });

  it("says where an element is that sits alone in its box", () => {
    showPage(`<ul><li>Shop</li><li><a id="cart">Cart</a></li></ul>
      <p id="end">End</p>`);
    attempt([{ kind: "move", ref: "cart", place: "before", target: "end" }]);
    expect(trials.list(document)).toMatchObject([
      { before: 'After item "Shop"', after: 'After list "Shop"' },
    ]);
  });

  it("names an element as the live page knows it, whatever was moved before", () => {
    const [, second] = document.querySelectorAll("#many p");
    if (!second) throw new Error("No second paragraph.");
    attempt([{ kind: "move", ref: "cart", place: "first_in", target: "many" }]);
    second.before(document.createElement("i"));
    trials.try(
      [{ kind: "style", ref: "x", styles: { color: "red" } }],
      document,
      () => second,
    );
    expect(trials.list(document).at(-1)?.selector).toBe(
      "#many > p:nth-of-type(2)",
    );
  });

  it("shows the page as it was only while asked", () => {
    attempt([{ kind: "text", ref: "shop", text: "Store" }]);
    expect(trials.onOriginal(() => pick("#shop").textContent)).toBe("Shop");
    expect(pick("#shop").textContent).toBe("Store");
  });

  it("counts dragging through colours as one change to undo", () => {
    const title = pick("#title");
    trials.pick(title, "color", "red");
    trials.pick(title, "color", "lime");
    trials.undo("last");
    expect(trials.list(document)).toEqual([]);
  });

  it("folds what is done to a new element into its HTML", () => {
    attempt([
      { kind: "add", place: "last_in", target: "many", html: "<p>New</p>" },
    ]);
    const added = document.querySelector("#many p:last-child");
    if (!added) throw new Error("Nothing was added.");
    trials.pick(added, "color", "red");
    expect(trials.list(document)).toMatchObject([
      { kind: "add", after: expect.stringContaining("color: red") as string },
    ]);
  });

  it("counts what is added to something new as part of it", () => {
    const html = '<ol><li id="one">One</li></ol>';
    attempt([{ kind: "add", place: "last_in", target: "many", html }]);
    const list = document.querySelector("#many ol");
    trials.try(
      [{ kind: "add", place: "last_in", target: "e1", html: "<li>Two</li>" }],
      document,
      () => list as Element,
    );
    expect(trials.list(document)).toMatchObject([
      { kind: "add", after: "<ol><li>One</li><li>Two</li></ol>" },
    ]);
  });

  it("names a new item by what is in it and by what it stands next to", () => {
    const item = (text: string) => `<li><a>${text}</a></li>`;
    showPage(`<ul id="menu">${item("Shop")}<li id="last">Cart</li></ul>`);
    const html = item("Help") + item("Blog");
    attempt([{ kind: "add", place: "last_in", target: "menu", html }]);
    expect(trials.list(document)).toMatchObject([
      { label: 'link "Help". After item "Cart"', selector: "#last" },
      { label: 'link "Blog". After item "Help"', selector: "#last" },
    ]);
  });

  it("skips a neighbour that has no words when it says where", () => {
    showPage(`<main><div id="e1"></div><p>Footer note</p></main>`);
    const html = "<section>New</section>";
    attempt([{ kind: "add", place: "after", target: "e1", html }]);
    expect(trials.list(document)).toMatchObject([
      { label: expect.stringMatching(/\. Before .*"Footer note"$/) },
    ]);
  });

  it("refuses a value that could load a file", () => {
    for (const value of ["url(https://x.test/a)", "u\\72l(//x.test)"]) {
      expect(() =>
        attempt([
          {
            kind: "style",
            ref: "title",
            styles: { "background-color": value },
          },
        ]),
      ).toThrow("may not load a file");
    }
  });
});
