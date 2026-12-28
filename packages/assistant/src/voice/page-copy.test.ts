// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createPageCopy } from "./page-copy.js";
import { pick, showPage } from "./test-page.js";

/** Copies the page in the order in which the screenshot library does. */
function copyPage() {
  const { takes, onCopied, finish } = createPageCopy(document.body);
  const copy = (node: Node): Node => {
    const made = node.cloneNode(false);
    const root = node instanceof Element ? node.shadowRoot : null;
    for (const child of (root ?? node).childNodes) {
      if (takes(child)) made.appendChild(copy(child));
    }
    if (node.nodeType === Node.ELEMENT_NODE) onCopied(made);
    return made;
  };
  const root = copy(document.body) as HTMLElement;
  finish(root);
  return root;
}

const find = (root: Element, selector: string) => {
  const found = root.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Nothing matches ${selector}.`);
  return found;
};

function scroll(selector: string, top: number) {
  Object.defineProperty(pick(selector), "scrollTop", { value: top });
}

beforeEach(() => vi.restoreAllMocks());

describe("createPageCopy", () => {
  it("shows nothing of what the site blocks but its room", () => {
    showPage(`<div data-specify-block class="card" style="height: 40px">
        Siti <img src="data:," alt="Siti"><b>Nurhaliza</b>
      </div>
      <canvas data-specify-block></canvas><p>Public</p>`);
    const copy = copyPage();
    expect(copy.innerHTML).not.toMatch(/Siti|Nurhaliza|data:|canvas/);
    expect(copy.textContent).toContain("Public");
    const room = find(copy, "div");
    expect(room.style.height).toBe("40px");
    expect(room.style.visibility).toBe("hidden");
  });

  it("stars out the words that the site masks", () => {
    showPage(`<p data-specify-mask>Siti <b>N</b></p>
      <input data-specify-mask value="Siti" placeholder="Your name">
      <iframe data-specify-mask srcdoc="Siti"></iframe><p>Public</p>`);
    const copy = copyPage();
    expect(find(copy, "p").textContent).toBe("**** *");
    expect(find(copy, "input").getAttribute("value")).toBe("****");
    expect(find(copy, "input").getAttribute("placeholder")).toBe("**** ****");
    expect(copy.innerHTML).not.toContain("Siti");
    expect(copy.textContent).toContain("Public");
  });

  it("leaves out what has no words to star out, however deep it is", () => {
    showPage(`<div data-specify-mask><p><canvas></canvas></p>
        <iframe srcdoc="Siti"></iframe><section id="host"></section></div>
      <canvas id="public"></canvas>`);
    pick("#host").attachShadow({ mode: "open" }).innerHTML =
      "<canvas></canvas>";
    const copy = copyPage();
    expect(copy.querySelectorAll("canvas, iframe")).toHaveLength(1);
    expect(find(copy, "canvas").id).toBe("public");
  });

  it("leaves the assistant's own parts out", () => {
    showPage("<p>Public</p><div data-specify-widget>Assistant</div>");
    expect(copyPage().textContent).toBe("Public");
  });

  it("has a box scrolled as far as the page has it", () => {
    showPage(`<aside style="overflow: auto; position: relative">Words
        <p>One</p>
        <i style="position: absolute; top: 300px">Badge</i>
        <b style="position: fixed; top: 10px">Menu</b>
      </aside>`);
    scroll("aside", 250);
    const copy = copyPage();
    expect(find(copy, "p").style.top).toBe("-250px");
    expect(find(copy, "i").style.top).toBe("50px");
    expect(find(copy, "b").style.top).toBe("10px");
    expect(find(copy, "aside > span").style.top).toBe("-250px");
    // A scroll bar would say that it is still at the top.
    expect(find(copy, "aside").style.overflow).toBe("hidden");
  });

  it("puts an open dialog over all else, with what is behind it dimmed", () => {
    showPage(`<main style="overflow: hidden"><dialog>Sure?</dialog></main>
      <dialog id="shut">Later</dialog>`);
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (
      this: Element,
      selector,
    ) {
      if (selector === ":modal") return this.closest("main") !== null;
      return selector !== ":popover-open" && matches.call(this, selector);
    });
    const copy = copyPage();
    const [backdrop, dialog] = [...copy.children].slice(-2);
    expect(dialog?.textContent).toBe("Sure?");
    expect(backdrop?.getAttribute("style")).toContain("position: fixed");
    expect(find(copy, "main").textContent).toBe("");
  });
});
