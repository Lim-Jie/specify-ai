// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
