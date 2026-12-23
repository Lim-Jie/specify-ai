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
});
