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
        written: "#14532d",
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

  it("gives back the exact style of an element, or the lack of one", () => {
    showPage(`<p id="some" style="opacity: 0.5; color: red !important;">One</p>
      <p id="none">Two</p>`);
    original = html();
    const styles = { color: "blue", width: "20px" };
    attempt([{ kind: "style", ref: "some", styles }]);
    attempt([{ kind: "style", ref: "none", styles }]);
    attempt([{ kind: "hide", ref: "none" }]);
    trials.undo("all");
    expect(html()).toBe(original);
  });

  it("keeps what the site has written itself in the meantime", () => {
    attempt([
      { kind: "style", ref: "title", styles: { color: "red" } },
      { kind: "text", ref: "shop", text: "Store" },
    ]);
    (find("title") as HTMLElement).style.color = "green";
    find("shop").textContent = "Shop (2)";
    trials.undo("all");
    expect(find("title").getAttribute("style")).toContain("color: green");
    expect(find("shop").textContent).toBe("Shop (2)");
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
    expect(trials.onLive(() => pick("#shop").textContent)).toBe("Shop");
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

  it("never tells private words as they were", () => {
    showPage(`
      <button id="open">Open <span data-specify-mask>Siti</span></button>
      <input id="name" data-specify-mask placeholder="Siti Nurhaliza">
      <button id="send" data-specify-mask>Send to Siti</button>
      <div id="note" contenteditable="true"><span>typed note</span></div>`);
    attempt(
      [{ kind: "text", ref: "open", text: "Open profile" }],
      [{ kind: "text", ref: "name", text: "Your name" }],
      [{ kind: "text", ref: "send", text: "Send" }],
      [{ kind: "text", ref: "note", text: "A note" }],
    );
    const changes = trials.list(document);
    expect(changes.map(({ before }) => before)).toEqual(
      Array(4).fill("[masked]"),
    );
    expect(JSON.stringify(changes)).not.toMatch(/Siti|typed note/);
  });

  it("tells the words beside a checkbox as they were", () => {
    showPage(`<label id="terms"><input type="checkbox"> Accept terms</label>`);
    attempt([{ kind: "text", ref: "terms", text: "I agree" }]);
    expect(trials.list(document)).toMatchObject([{ before: "Accept terms" }]);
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

describe("a change that is done over again", () => {
  const card = (text: string) => `<div class="card">${text}</div>`;
  let trials: ReturnType<typeof createTrials>;
  let original: string;
  type Edit = Parameters<typeof trials.try>[0][number];

  beforeEach(() => {
    vi.restoreAllMocks();
    showPage(PAGE);
    original = html();
    trials = createTrials();
  });

  const bare = () =>
    html().replaceAll(' style=""', "").replaceAll("<!---->", "");
  /** One call of the Developer, where a ref is a selector. */
  const attempt = (...edits: Edit[]) => trials.try(edits, document, pick);
  const addFirst = () =>
    attempt({
      kind: "add",
      place: "after",
      target: "#title",
      html: card("First"),
    });
  const cards = () =>
    [...document.querySelectorAll(".card")].map((one) => one.textContent);
  const listed = () =>
    trials.list(document).map(({ kind, after }) => `${kind} ${after}`);

  it("has the last version in the place of the first, and only that", () => {
    addFirst();
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    expect(cards()).toEqual(["Second"]);
    expect(pick(".card").previousElementSibling).toBe(pick("#title"));
    expect(listed()).toEqual([`add ${card("Second")}`]);

    attempt({ kind: "replace", ref: ".card", html: card("Third") });
    expect(cards()).toEqual(["Third"]);
    expect(listed()).toEqual([`add ${card("Third")}`]);
  });

  it.each<[string, () => void]>([
    [
      "hidden and added beside in one call",
      () =>
        attempt(
          { kind: "hide", ref: ".card" },
          {
            kind: "add",
            place: "after",
            target: ".card",
            html: card("Second"),
          },
        ),
    ],
    [
      "added beside and then hidden",
      () =>
        attempt(
          {
            kind: "add",
            place: "before",
            target: ".card",
            html: card("Second"),
          },
          { kind: "hide", ref: ".card:last-of-type" },
        ),
    ],
    [
      "restyled out of sight, with the next one added in another call",
      () => {
        attempt({ kind: "style", ref: ".card", styles: { display: "none" } });
        attempt({
          kind: "add",
          place: "after",
          target: "#title",
          html: card("Second"),
        });
      },
    ],
  ])("ends as one entry when the first is %s", (_how, redo) => {
    const [first] = addFirst();
    redo();
    expect(first?.element.isConnected).toBe(false);
    expect(cards()).toEqual(["Second"]);
    expect(listed()).toEqual([`add ${card("Second")}`]);
  });

  it("goes back one version at a time, and then to the page as it was", () => {
    addFirst();
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    attempt({ kind: "replace", ref: ".card", html: card("Third") });
    trials.undo("last");
    expect(cards()).toEqual(["Second"]);
    trials.undo("last");
    expect(cards()).toEqual(["First"]);
    expect(listed()).toEqual([`add ${card("First")}`]);
    trials.undo("last");
    expect(html()).toBe(original);

    addFirst();
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    trials.undo("all");
    expect(html()).toBe(original);
    expect(trials.list(document)).toEqual([]);
  });

  it("can be hidden altogether, and brought back", () => {
    addFirst();
    attempt({ kind: "hide", ref: ".card" });
    expect(trials.list(document)).toEqual([]);
    expect(trials.elements(document)).toEqual([]);
    trials.undo("last");
    expect(cards()).toEqual(["First"]);
  });

  it("takes what was done to the earlier version along", () => {
    addFirst();
    trials.pick(pick(".card"), "color", "red");
    attempt(
      { kind: "text", ref: ".card", text: "Changed" },
      { kind: "add", place: "last_in", target: ".card", html: "<b>New</b>" },
    );
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    expect(listed()).toEqual([`add ${card("Second")}`]);
    trials.undo("last");
    expect(pick(".card").textContent).toBe("ChangedNew");
    expect((pick(".card") as HTMLElement).style.color).toBe("red");
  });

  it("changes a part of something new in place", () => {
    attempt({
      kind: "add",
      place: "last_in",
      target: "#many",
      html: "<ol><li>One</li><li>Two</li></ol>",
    });
    attempt({ kind: "replace", ref: "ol li", html: "<li>Uno</li>" });
    expect(listed()).toEqual(["add <ol><li>Uno</li><li>Two</li></ol>"]);
    attempt({ kind: "hide", ref: "ol li:last-of-type" });
    expect(listed()).toEqual(["add <ol><li>Uno</li></ol>"]);
  });

  it("gives an element of the site back when it was moved in there", () => {
    addFirst();
    attempt(
      { kind: "move", ref: "#cart", place: "last_in", target: ".card" },
      { kind: "style", ref: "#cart", styles: { width: "20px" } },
    );
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    expect(pick("nav").lastElementChild).toBe(pick("#cart"));
    expect(trials.list(document)).toMatchObject([
      { kind: "style", selector: "#cart", property: "width" },
      { kind: "add", after: card("Second") },
    ]);
    trials.undo("last");
    expect(pick(".card").contains(pick("#cart"))).toBe(true);
    trials.undo("all");
    expect(bare()).toBe(original);
  });

  it("hides an element of the site, which the developers have to take out", () => {
    attempt({ kind: "replace", ref: "#about", html: "<b>Story</b>" });
    attempt({
      kind: "replace",
      ref: "nav b",
      html: "<b>Us</b>",
    });
    expect(listed()).toEqual(["hide Hidden", "add <b>Us</b>"]);
    expect(trials.list(document)[0]?.selector).toBe("#about");
  });

  it("leaves out what was done to an element that is hidden by now", () => {
    attempt(
      { kind: "style", ref: "#many", styles: { color: "red" } },
      { kind: "add", place: "last_in", target: "#many", html: card("In it") },
      { kind: "hide", ref: "#many p" },
    );
    attempt({ kind: "hide", ref: "#many" });
    expect(listed()).toEqual(["hide Hidden"]);
    trials.undo("last");
    expect(listed()).toHaveLength(3);
  });

  it("does not list what is shown again as hidden", () => {
    attempt({ kind: "hide", ref: "#many" });
    attempt({ kind: "style", ref: "#many", styles: { display: "block" } });
    expect(trials.list(document)).toEqual([]);
    attempt({ kind: "style", ref: "#many", styles: { display: "flex" } });
    expect(trials.list(document)).toMatchObject([
      { kind: "style", before: "block", after: "flex" },
    ]);
  });

  it("leaves the page alone when the new HTML is refused", () => {
    addFirst();
    const shown = html();
    expect(() =>
      attempt({
        kind: "replace",
        ref: ".card",
        html: "<script>alert(1)</script>",
      }),
    ).toThrow("script can't be used");
    expect(html()).toBe(shown);
  });

  it("cleans the new HTML as it cleans what is added", () => {
    addFirst();
    attempt({
      kind: "replace",
      ref: ".card",
      html: `<p id="title" onclick="alert(1)" style="background: url(//x.test)">
        <a href="javascript:alert(1)">Go</a><img src="x" onerror="alert(1)">
        <script>alert(1)</script></p>`,
    });
    const added = pick("#title").nextElementSibling;
    expect(added?.outerHTML.replace(/\s+/g, " ")).toBe(
      '<p> <a href="#">Go</a> </p>',
    );
  });

  it("refuses to change what the same call has taken out", () => {
    addFirst();
    const shown = html();
    expect(() =>
      attempt(
        { kind: "hide", ref: ".card" },
        { kind: "text", ref: ".card", text: "Late" },
      ),
    ).toThrow("was taken out");
    expect(html()).toBe(shown);
  });

  it("is saved, and shown to others, as the final version alone", () => {
    addFirst();
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    const changes = trials.list(document);
    trials.keep("one");
    expect(trials.saved.isBroken).toBe(false);
    expect(trials.saved.seen).toEqual(["one"]);

    trials.saved.show(document, []);
    expect(bare()).toBe(original);
    trials.saved.show(document, [{ id: "one", changes }]);
    expect(cards()).toEqual(["Second"]);
  });

  it("is forgotten with the page it was on", () => {
    addFirst();
    attempt({ kind: "replace", ref: ".card", html: card("Second") });
    const next = document.implementation.createHTMLDocument("");
    expect(trials.list(next)).toEqual([]);
    trials.undo("all");
    expect(cards()).toEqual(["Second"]);
  });
});

describe("the changes of the comments on the board", () => {
  let trials: ReturnType<typeof createTrials>;
  let original: string;
  type Edits = Parameters<typeof trials.try>[0];

  beforeEach(() => {
    vi.restoreAllMocks();
    showPage(PAGE);
    original = html();
    trials = createTrials();
  });

  // The browser writes a style its own way once it was touched.
  const bare = () => html().replaceAll(' style=""', "").replace(';"', '"');

  /** What a conversation writes down about these edits, with none kept. */
  function noteDown(id: string, ...edits: Edits[number][]) {
    trials.try(edits, document, find);
    const changes = trials.list(document);
    trials.undo("all");
    return { id, changes };
  }

  const help = {
    kind: "add",
    place: "after",
    target: "shop",
    html: "<a>Help</a><a>Blog</a>",
  } as const;

  it("ends the same when it is done again from what was written down", () => {
    const edits: Edits = [
      { kind: "style", ref: "title", styles: { color: "#14532d" } },
      { kind: "text", ref: "about", text: "Our story" },
      { kind: "move", ref: "cart", place: "before", target: "shop" },
      { kind: "hide", ref: "shop" },
      help,
    ];
    trials.try(edits, document, find);
    const tried = html();
    const changes = trials.list(document);
    trials.undo("all");
    expect(bare()).toBe(original);

    trials.saved.show(document, [{ id: "one", changes }]);
    expect(html()).toBe(tried);
    trials.saved.show(document, []);
    expect(bare()).toBe(original);
  });

  it("moves the real element into something new, with what was done to it", () => {
    trials.try(
      [
        {
          kind: "add",
          place: "first_in",
          target: "many",
          html: '<div class="card"></div>',
        },
      ],
      document,
      find,
    );
    trials.try(
      [
        { kind: "move", ref: "title", place: "first_in", target: "card" },
        { kind: "style", ref: "title", styles: { width: "200px" } },
      ],
      document,
      (ref) => (ref === "card" ? pick(".card") : find(ref)),
    );
    const heading = pick("#title");
    const tried = html();
    const changes = trials.list(document);
    expect(changes).toMatchObject([
      {
        kind: "add",
        after: '<div class="card"><h1 data-moved-from="#title"></h1></div>',
      },
      { kind: "style", selector: "#title", property: "width" },
    ]);
    expect(trials.elements(document)).toEqual([
      { kind: "add", element: pick(".card") },
    ]);
    expect(trials.isAdded(heading)).toBe(false);
    trials.undo("all");
    expect(bare()).toBe(original);

    trials.saved.show(document, [{ id: "one", changes }]);
    expect(html()).toBe(tried);
    expect(pick(".card").firstElementChild).toBe(heading);
    trials.saved.show(document, []);
    expect(bare()).toBe(original);
  });

  it("puts all comments together, and takes out the one that is done", () => {
    const first = noteDown("first", help);
    const second = noteDown("second", { ...help, html: "<a>News</a>" });
    const third = noteDown("third", {
      kind: "text",
      ref: "title",
      text: "Bowls",
    });
    trials.saved.show(document, [first, second, third]);
    expect(pick("nav").textContent).toBe("ShopHelpBlogNewsAboutCart");
    expect(pick("h1").textContent).toBe("Bowls");
    expect(trials.saved.seen).toEqual(["first", "second", "third"]);

    trials.saved.show(document, [second, third]);
    expect(pick("nav").textContent).toBe("ShopNewsAboutCart");
    expect(pick("h1").textContent).toBe("Bowls");
  });

  it("tells a comment apart that a newer one hides", () => {
    const first = noteDown("first", help);
    const inside = noteDown("inside", {
      ...help,
      place: "first_in",
      target: "many",
    });
    const newer = noteDown("newer", { kind: "hide", ref: "many" });
    trials.saved.show(document, [first, inside, newer]);
    expect(trials.saved.seen).toEqual(["first", "newer"]);
    expect(trials.saved.covered).toBe(1);
  });

  it("lists what is tried on top as the live page knows it", () => {
    trials.saved.show(document, [noteDown("first", help)]);
    trials.try(
      [{ kind: "style", ref: "about", styles: { color: "red" } }],
      document,
      find,
    );
    const [change] = trials.list(document);
    expect(change).toMatchObject({ kind: "style", selector: "#about" });
    expect(change).not.toHaveProperty("basedOn");
    expect(trials.onBase(() => pick("nav").textContent)).toContain("Help");
    expect(trials.onLive(() => pick("nav").textContent)).toBe("ShopAboutCart");
    expect(pick("nav").textContent).toBe("ShopHelpBlogAboutCart");
  });

  it("goes with the earlier comment when it is about what that one added", () => {
    const first = noteDown("first", help);
    trials.saved.show(document, [first]);
    const [, added] = document.querySelectorAll("nav a");
    if (!added) throw new Error("Nothing was added.");
    trials.try(
      [{ kind: "text", ref: "e1", text: "Support" }],
      document,
      () => added,
    );
    const changes = trials.list(document);
    expect(changes).toMatchObject([{ kind: "text", basedOn: "first" }]);
    trials.undo("all");

    const second = { id: "second", changes };
    trials.saved.show(document, [first, second]);
    expect(pick("nav").textContent).toBe("ShopSupportBlogAboutCart");
    trials.saved.show(document, [second]);
    expect(bare()).toBe(original);
  });

  it("keeps what was just sent as a comment, without doing it again", () => {
    trials.try([help], document, find);
    const added = pick("nav").children[1];
    trials.keep("new");
    expect(trials.isTrying).toBe(false);
    expect(trials.list(document)).toEqual([]);
    expect(pick("nav").children[1]).toBe(added);
    expect(trials.saved.isOf([{ id: "new", changes: [] }])).toBe(true);
    trials.saved.show(document, []);
    expect(bare()).toBe(original);
  });

  it("leaves them alone while something is tried on top", () => {
    const first = noteDown("first", help);
    trials.try([{ kind: "hide", ref: "about" }], document, find);
    trials.saved.show(document, [first]);
    expect(pick("nav").textContent).toBe("ShopAboutCart");
  });

  it("tells what is tried apart from a comment that has left beneath it", () => {
    const color = (value: string): Edits[number] => ({
      kind: "style",
      ref: "about",
      styles: { color: value },
    });
    const first = noteDown("first", color("red"));
    const second = noteDown("second", { kind: "hide", ref: "shop" });
    trials.saved.show(document, [first, second]);
    trials.try([color("blue")], document, find);
    expect(trials.list(document)).toMatchObject([{ before: "#FF0000" }]);
    const { revision } = trials;

    expect(trials.saved.show(document, [second])).toBe(true);
    expect(trials.saved.seen).toEqual(["second"]);
    expect(trials.list(document)).toMatchObject([
      { before: "#0000EE", after: "#0000FF" },
    ]);
    expect(trials.revision).toBe(revision);
    trials.undo("all");
    trials.saved.show(document, []);
    expect(html()).toBe(original);
  });

  it("keeps a comment for as long as something is tried on what it added", () => {
    const first = noteDown("first", help);
    trials.saved.show(document, [first]);
    trials.try(
      [{ kind: "add", place: "after", target: "e1", html: "<a>News</a>" }],
      document,
      () => pick("nav").children[1] as Element,
    );
    expect(trials.saved.show(document, [])).toBe(false);
    expect(pick("nav").textContent).toBe("ShopHelpNewsBlogAboutCart");
    trials.undo("all");
    trials.saved.show(document, []);
    expect(html()).toBe(original);
  });

  it("does the rest of a comment when a part of it has no place", () => {
    const first = noteDown(
      "first",
      { kind: "text", ref: "title", text: "Bowls" },
      { kind: "hide", ref: "about" },
    );
    const late = pick("#about");
    const behind = pick("#shop");
    late.remove();
    trials.saved.show(document, [first]);
    expect(pick("h1").textContent).toBe("Bowls");
    expect(trials.saved.canFindMore(document, () => true)).toBe(false);
    behind.after(late);
    expect(trials.saved.canFindMore(document, () => true)).toBe(true);
  });

  it("skips an older comment that did not say where", () => {
    const { changes } = noteDown("first", help);
    const older = changes.map(({ place: _place, ...change }) => change);
    trials.saved.show(document, [{ id: "older", changes: older }]);
    expect(bare()).toBe(original);
    expect(trials.saved.seen).toEqual([]);
  });

  it("gives up an element whose old place the site has drawn anew", () => {
    const moved = noteDown("moved", {
      kind: "move",
      ref: "cart",
      place: "first_in",
      target: "many",
    });
    trials.saved.show(document, [moved]);
    pick("nav").innerHTML = '<a id="cart" href="/cart">Cart</a>';
    trials.saved.show(document, []);
    expect(document.querySelectorAll("#cart")).toHaveLength(1);
    expect(pick("#many").textContent).toBe("OneTwo");
  });

  describe("with an element moved out of a list the site still draws", () => {
    const list = () => pick("nav");
    const order = () => [...list().children].map((item) => item.id).join(" ");
    let cart: Element;

    beforeEach(() => {
      cart = pick("#cart");
      trials.try(
        [{ kind: "move", ref: "cart", place: "first_in", target: "many" }],
        document,
        find,
      );
    });

    it("lets the site take the element away", () => {
      expect(list().removeChild(cart)).toBe(cart);
      expect(cart.isConnected).toBe(false);
      trials.undo("all");
      expect(order()).toBe("shop about");
      expect(pick("#many").textContent).toBe("OneTwo");
    });

    it("lets the site put another one before it", () => {
      const added = document.createElement("a");
      added.id = "blog";
      list().insertBefore(added, cart);
      trials.undo("all");
      expect(order()).toBe("shop about blog cart");
    });

    it("lets the site give it a new place", () => {
      list().insertBefore(cart, pick("#shop"));
      expect(cart.parentElement).toBe(pick("#many"));
      trials.undo("all");
      expect(order()).toBe("cart shop about");
      list().appendChild(cart);
      expect(order()).toBe("shop about cart");
    });
  });
});
