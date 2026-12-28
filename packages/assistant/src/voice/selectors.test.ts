// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { generateSelectors } from "./selectors.js";

/** A page of its own, as the assistant's copy is, beside the global one. */
function framePage(html: string) {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const page = frame.contentDocument;
  if (!page) throw new Error("The frame has no document.");
  page.body.innerHTML = html;
  return page;
}

function elementOf(page: Document, selector: string) {
  const element = page.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

// jsdom 27 has no `CSS`, and no name in these pages needs escaping.
beforeEach(() => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("generateSelectors of the assistant", () => {
  it("names an element by nothing that repeats the secret of the page", () => {
    const secret = "4f1a9c0be27d";
    window.history.replaceState(null, "", `/invite?token=${secret}`);
    const page = framePage(
      `<p>One</p><p id="code-${secret}" class="note ${secret}" data-testid="${secret}" aria-label="Code ${secret}">Two</p><p class="note">Three</p>`,
    );
    const element = elementOf(page, `#code-${secret}`);
    const { best, strategies } = generateSelectors(element);
    window.history.replaceState(null, "", "/");
    expect(JSON.stringify(strategies)).not.toContain(secret);
    expect(elementOf(page, best)).toBe(element);
  });

  it("picks an authored hyphenated class over the position", () => {
    const page = framePage(`<h1 class="hero-title">Welcome</h1><h1>Other</h1>`);

    expect(generateSelectors(elementOf(page, ".hero-title")).best).toBe(
      "h1.hero-title",
    );
  });

  it("keeps a state class out, so the slide is found by its position", () => {
    const page = framePage(`
      <div class="swiper-slide swiper-slide-active">One</div>
      <div class="swiper-slide swiper-slide-next">Two</div>
      <div class="swiper-slide">Three</div>`);

    const { best } = generateSelectors(elementOf(page, ".swiper-slide-next"));

    expect(best).toBe("body > div:nth-of-type(2)");
  });

  it("starts no path at an id React generated", () => {
    const page = framePage(`<div id="_r_1_"><p>One</p><p>Two</p></div>`);

    const { best, strategies } = generateSelectors(elementOf(page, "p + p"));

    expect(strategies.id).toBeUndefined();
    expect(best).toBe("body > div > p:nth-of-type(2)");
  });

  it("starts the path only at an id the page uses once", () => {
    const page = framePage(`
      <nav id="menu"><a>Home</a><a>About</a></nav>
      <nav id="menu"><a>Home</a><a>About</a></nav>`);
    const about = elementOf(page, "nav + nav > a + a");

    const { best } = generateSelectors(about);

    expect(best).toBe("body > nav:nth-of-type(2) > a:nth-of-type(2)");
    expect([...page.querySelectorAll(best)]).toEqual([about]);
  });

  it.each([
    `<button data-specify-mask aria-label="Message Siti">Siti</button>`,
    `<input data-specify-mask placeholder="Siti">`,
    `<div data-specify-block><button aria-label="Message Siti"></button></div>`,
    `<div contenteditable="true"><a aria-label="Siti">@Siti</a></div>`,
    `<div role="combobox"><button aria-label="Remove Siti"></button></div>`,
    `<button aria-label="Message Siti"><b data-specify-mask>Siti</b></button>`,
  ])("leaves the private name out of %s", (html) => {
    const page = framePage(html);
    const element = elementOf(page, "button, input, a");

    const selectors = generateSelectors(element);

    expect(JSON.stringify(selectors)).not.toContain("Siti");
    expect([...page.querySelectorAll(selectors.best)]).toEqual([element]);
  });

  it("leaves pages React keeps hidden out of the unique test and the position", () => {
    const hiddenPage = (html: string) =>
      `<div style="display: none !important">${html}</div>`;
    const page = framePage(`
      <div><h1 data-testid="title">Pricing</h1></div>
      ${hiddenPage(`<h1 data-testid="title">Home</h1>`)}
      <div><a>Contact</a></div>`);
    const contact = elementOf(page, "a");

    const { best } = generateSelectors(contact);

    expect(generateSelectors(elementOf(page, "h1")).best).toBe(
      '[data-testid="title"]',
    );
    expect([...page.querySelectorAll(best)]).toEqual([contact]);
    page.body.innerHTML = `<div><h1>Pricing</h1></div><div><a>Contact</a></div>`;
    expect([...page.querySelectorAll(best)]).toEqual([elementOf(page, "a")]);
  });
});
