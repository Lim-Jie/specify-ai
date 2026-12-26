// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { captureElementContext } from "./element-context.js";
import {
  generateSelectors,
  isGeneratedId,
  isUnstableClass,
  resolveElement,
} from "./selector.js";

function showPage(html: string) {
  document.body.innerHTML = html;
}

function elementOf(selector: string) {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

function isLaidOut(element: Element) {
  for (
    let current: Element | null = element;
    current;
    current = current.parentElement
  ) {
    if (getComputedStyle(current).display === "none") return false;
  }
  return true;
}

// jsdom lays nothing out, so every element would have an empty box.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return isLaidOut(this)
        ? DOMRect.fromRect({ width: 100, height: 20 })
        : DOMRect.fromRect();
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("isUnstableClass", () => {
  it.each([
    "hero-title",
    "btn-primary",
    "card__title",
    "items-center",
    "text-white",
    "swiper-slide",
    "MuiButton-root",
    "text-2xl",
  ])("keeps the authored name %s", (name) => {
    expect(isUnstableClass(name)).toBe(false);
  });

  it.each([
    "Card_title__a1B2c",
    "page-module__E0kJGG__title",
    "css-1q2w3e",
    "sc-bdVaJa",
    "_title_x7k2p_12",
    "[mask-type:luminance]",
    "md:[mask-type:luminance]",
  ])("leaves out the generated name %s", (name) => {
    expect(isUnstableClass(name)).toBe(true);
  });

  it.each([
    "active",
    "is-active",
    "isOpen",
    "menu--open",
    "tab_selected",
    "swiper-slide-active",
    "swiper-slide-next",
    "swiper-slide-prev",
    "is-current",
    "hidden",
  ])("leaves out the state %s", (name) => {
    expect(isUnstableClass(name)).toBe(true);
  });
});

describe("generateSelectors with class names", () => {
  it("picks an authored hyphenated class over the position", () => {
    showPage(`<h1 class="hero-title">Welcome</h1><h1>Other</h1>`);

    expect(generateSelectors(elementOf(".hero-title")).best).toBe(
      "h1.hero-title",
    );
  });

  it("keeps a state class out, so the slide is found by its position", () => {
    showPage(`
      <div class="swiper-slide swiper-slide-active">One</div>
      <div class="swiper-slide swiper-slide-next">Two</div>
      <div class="swiper-slide">Three</div>`);

    const { best } = generateSelectors(elementOf(".swiper-slide-next"));

    expect(best).toBe("body > div:nth-of-type(2)");
  });
});

describe("generateSelectors with ids", () => {
  it.each([":r1:", "«r1»", "_r_1_", "_R_2a_", "_R_ab1H2_", "radix-_r_3_"])(
    "treats the React id %s as generated",
    (id) => {
      expect(isGeneratedId(id)).toBe(true);
    },
  );

  it.each(["main", "pricing-table", "hero_section", "user_r_1_name"])(
    "treats %s as written in the app",
    (id) => {
      expect(isGeneratedId(id)).toBe(false);
    },
  );

  it("starts no path at an id React generated", () => {
    showPage(`<div id="_r_1_"><p>One</p><p>Two</p></div>`);

    const { best, strategies } = generateSelectors(elementOf("p + p"));

    expect(strategies.id).toBeUndefined();
    expect(best).toBe("body > div > p:nth-of-type(2)");
  });

  it("starts the path only at an id the page uses once", () => {
    showPage(`
      <nav id="menu"><a>Home</a><a>About</a></nav>
      <nav id="menu"><a>Home</a><a>About</a></nav>`);
    const about = elementOf("nav + nav > a + a");

    const { best } = generateSelectors(about);

    expect(best).toBe("body > nav:nth-of-type(2) > a:nth-of-type(2)");
    expect(resolveElement(best)).toBe(about);
  });
});

describe("generateSelectors with names that are private", () => {
  it.each([
    `<button data-specify-mask aria-label="Message Siti">Siti</button>`,
    `<input data-specify-mask placeholder="Siti">`,
    `<div data-specify-block><button aria-label="Message Siti"></button></div>`,
    `<div contenteditable="true"><a aria-label="Siti">@Siti</a></div>`,
    `<div role="combobox"><button aria-label="Remove Siti"></button></div>`,
    `<button aria-label="Message Siti"><b data-specify-mask>Siti</b></button>`,
  ])("leaves them out of %s", (html) => {
    showPage(html);
    const element = elementOf("button, input, a");

    const selectors = generateSelectors(element);

    expect(JSON.stringify(selectors)).not.toContain("Siti");
    expect(resolveElement(selectors.best, selectors.strategies)).toBe(element);
  });

  it("still finds an element by a name that is not", () => {
    showPage(`<button aria-label="Close"></button><input placeholder="Email">`);

    expect(generateSelectors(elementOf("button")).best).toBe(
      'button[aria-label="Close"]',
    );
    expect(generateSelectors(elementOf("input")).best).toBe(
      'input[placeholder="Email"]',
    );
  });
});

describe("generateSelectors on a page with a secret in its address", () => {
  const SECRET = "4f1a9c0be27d";

  beforeEach(() => {
    window.history.replaceState(null, "", `/invite?token=${SECRET}`);
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it.each([
    `<p>One</p><p id="target" data-testid="code-${SECRET}">Code</p>`,
    `<p>One</p><p id="target-${SECRET}">Code</p>`,
    `<p>One</p><p id="target" class="invite ${SECRET}">Code</p><p class="invite">Two</p>`,
    `<p>One</p><button id="target" aria-label="Copy ${SECRET}"></button>`,
    `<p>One</p><input id="target" placeholder="${SECRET}">`,
    `<p>One</p><input id="target" name="${SECRET}">`,
    `<div id="${SECRET}"><p>One</p><b id="target">Code</b></div>`,
  ])("leaves the secret out of %s and still finds it", (html) => {
    showPage(html);
    const element = elementOf("[id^=target]");
    // Without its id, so the names that hold the secret are tried.
    if (!element.id.includes(SECRET)) element.removeAttribute("id");

    const selectors = generateSelectors(element);

    expect(JSON.stringify(selectors)).not.toContain(SECRET);
    expect(resolveElement(selectors.best, selectors.strategies)).toBe(element);
  });

  it("finds an element at its position by a description that hides the secret", () => {
    showPage(`<p>One</p><p>${SECRET}</p>`);
    const element = elementOf("p + p");
    const { best, strategies } = generateSelectors(element);
    const { elementDescription } = captureElementContext(element, strategies);

    expect(elementDescription).toBe('p "[redacted]"');
    for (const saved of [elementDescription, `p "${SECRET}"`]) {
      expect(resolveElement(best, strategies, document, saved)).toBe(element);
    }
    expect(resolveElement(best, strategies, document, 'p "Two"')).toBeNull();
  });
});

describe("resolveElement after the page changed", () => {
  function remember(selector: string) {
    const element = elementOf(selector);
    const { best, strategies } = generateSelectors(element);
    const { elementDescription } = captureElementContext(element, strategies);
    return { best, strategies, elementDescription };
  }

  it("finds nothing at a position that now holds another element", () => {
    showPage(`<ul><li>Apple</li><li>Banana</li></ul>`);
    const banana = remember("li + li");

    showPage(`<ul><li>Banana</li><li>Cherry</li></ul>`);

    expect(
      resolveElement(
        banana.best,
        banana.strategies,
        document,
        banana.elementDescription,
      ),
    ).toBeNull();
  });

  it("finds the element at its position while it is still the one described", () => {
    showPage(`<ul><li>Apple</li><li>Banana</li></ul>`);
    const banana = remember("li + li");

    showPage(`<ul><li>Apricot</li><li>Banana</li></ul>`);

    expect(
      resolveElement(
        banana.best,
        banana.strategies,
        document,
        banana.elementDescription,
      ),
    ).toBe(elementOf("li + li"));
  });

  it.each([
    [
      "a row with a checkbox",
      (name: string) => `<li><input type="checkbox"> ${name}</li>`,
    ],
    [
      "a card with a field",
      (name: string) => `<li>${name} <textarea>typed</textarea></li>`,
    ],
    [
      "a row with a masked part",
      (name: string) => `<li>${name} <b data-specify-mask>Siti</b></li>`,
    ],
  ])("finds nothing where %s made place for the next one", (_case, row) => {
    showPage(`<ul>${["Milk", "Bread", "Rice"].map(row).join("")}</ul>`);
    const bread = remember("li:nth-of-type(2)");

    showPage(`<ul>${["Bread", "Rice"].map(row).join("")}</ul>`);

    expect(
      resolveElement(
        bread.best,
        bread.strategies,
        document,
        bread.elementDescription,
      ),
    ).toBeNull();
  });

  it("accepts a bare tag name, as written for private text", () => {
    showPage(`<ul><li>Apple</li><li>Banana</li></ul>`);
    const { best, strategies } = remember("li + li");

    expect(resolveElement(best, strategies, document, "li")).toBe(
      elementOf("li + li"),
    );
  });

  it.each([
    [
      "holds a field",
      `<form><label>Name</label><input><button>Send</button></form>`,
      "form",
      'form "NameSend"',
    ],
    [
      "is a label around its field",
      `<label>Size <select><option>Small</option></select></label>`,
      "label",
      'label "Size Small"',
    ],
    [
      "is masked",
      `<button data-specify-mask aria-label="Message Siti">Siti</button>`,
      "button",
      'button "Message Siti"',
    ],
    [
      "holds a masked part",
      `<p>Open <span data-specify-mask>Siti</span></p>`,
      "p",
      'p "Open Siti"',
    ],
  ])(
    "finds an element that %s by a description saved before private text was left out",
    (_case, html, tag, saved) => {
      showPage(`<main>${html}</main><main>${html}</main>`);
      const element = elementOf(`main + main > ${tag}`);
      const position = generateSelectors(element).strategies.nthOfType ?? "";

      expect(
        resolveElement(null, { nthOfType: position }, document, saved),
      ).toBe(element);
      expect(
        resolveElement(
          null,
          { nthOfType: position },
          document,
          `${tag} "Another"`,
        ),
      ).toBeNull();
    },
  );

  it("picks one of several masked elements by a description saved before its text was left out", () => {
    showPage(`
      <p class="name" data-specify-mask>Siti</p>
      <p class="name" data-specify-mask>Aminah</p>`);

    expect(resolveElement("p.name", undefined, document, 'p "Aminah"')).toBe(
      elementOf("p + p"),
    );
  });

  it("finds nothing where several visible elements fit and none is described", () => {
    showPage(`<p class="note">One</p><p class="note">Two</p>`);

    expect(resolveElement("p.note")).toBeNull();
    expect(resolveElement("p.note", undefined, document, 'p "Three"')).toBe(
      null,
    );
  });

  it("picks the one of several visible elements that is described", () => {
    showPage(`<p class="note">One</p><p class="note">Two</p>`);

    expect(resolveElement("p.note", undefined, document, 'p "Two"')).toBe(
      elementOf("p + p"),
    );
  });

  it("prefers the visible twin over a hidden one", () => {
    showPage(
      `<p class="note" style="display: none">One</p><p class="note">Two</p>`,
    );

    expect(resolveElement("p.note")).toBe(elementOf("p + p"));
  });

  it("finds an element by a stable selector after its text changed", () => {
    showPage(`<h1 class="hero-title">Welcome</h1>`);
    const title = remember("h1");

    showPage(`<h1 class="hero-title">Hello</h1>`);

    expect(
      resolveElement(
        title.best,
        title.strategies,
        document,
        title.elementDescription,
      ),
    ).toBe(elementOf("h1"));
  });
});

describe("generateSelectors beside pages React keeps hidden", () => {
  // Next.js Cache Components keep earlier pages after the current one, each
  // hidden the way React hides an `<Activity mode="hidden">`.
  const hiddenPage = (html: string) =>
    `<div style="display: none !important">${html}</div>`;

  it("leaves a hidden earlier page out of the unique test", () => {
    showPage(`
      <div><h1 data-testid="title">Pricing</h1></div>
      ${hiddenPage(`<h1 data-testid="title">Home</h1>`)}`);

    expect(generateSelectors(elementOf("h1")).best).toBe(
      '[data-testid="title"]',
    );
  });

  it("writes a position after the pages that fits with and without them", () => {
    showPage(`
      <div><p>Pricing</p></div>
      ${hiddenPage(`<p>Home</p>`)}
      ${hiddenPage(`<p>About</p>`)}
      <div><a>Contact</a></div>`);
    const contact = elementOf("a");

    const { best } = generateSelectors(contact);

    expect(resolveElement(best)).toBe(contact);
    showPage(`<div><p>Pricing</p></div><div><a>Contact</a></div>`);
    expect(resolveElement(best)).toBe(elementOf("a"));
  });
});
