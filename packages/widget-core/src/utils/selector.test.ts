// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { generateSelectors, isUnstableClass } from "./selector.js";

function showPage(html: string) {
  document.body.innerHTML = html;
}

function elementOf(selector: string) {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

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
