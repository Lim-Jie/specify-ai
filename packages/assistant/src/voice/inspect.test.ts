// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { createElementRefs } from "./element-refs.js";
import { inspectElement } from "./inspect.js";
import { pick, showPage } from "./test-page.js";

afterEach(() => vi.restoreAllMocks());

describe("inspectElement", () => {
  it("never shows private text, whatever element is looked at", () => {
    showPage(`
      <section id="all">
        <div contenteditable="true"><p>rich secret</p>stored secret
          <img alt="secret plan" src="/a.png"><a aria-label="Siti" href="/u">@Siti</a></div>
        <div contenteditable="plaintext-only"><p>plain secret</p></div>
        <button data-specify-mask aria-label="Message Siti">Siti</button>
        <input data-specify-mask placeholder="Siti Nurhaliza">
        <p data-specify-mask>Account of Siti</p>
        <textarea>typed note</textarea>
      </section>`);
    const refs = createElementRefs();
    for (const element of document.querySelectorAll("#all, #all *")) {
      expect(inspectElement(element, refs).description).not.toMatch(
        /secret|Siti|typed note/,
      );
    }
  });

  it("tells the colours a site names in a layer, as Tailwind v4 does", () => {
    showPage(`
      <style>@layer theme { :root { --color-brand: #1d4ed8; } }</style>
      <p id="text">Hello</p>`);
    // jsdom applies no rule inside a layer, where a browser does.
    document.documentElement.style.setProperty("--color-brand", "#1d4ed8");
    const { description } = inspectElement(pick("#text"), createElementRefs());
    expect(description).toContain(
      "Colours the site has names for: --color-brand: #1D4ED8",
    );
  });

  it("still shows what a field is for", () => {
    showPage('<input id="email" type="email" placeholder="Email address">');
    const { description } = inspectElement(pick("#email"), createElementRefs());
    expect(description).toContain('placeholder="Email address"');
  });
});
