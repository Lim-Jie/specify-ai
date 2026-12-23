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
        <div contenteditable="true"><p>rich secret</p>stored secret</div>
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

  it("still shows what a field is for", () => {
    showPage('<input id="email" type="email" placeholder="Email address">');
    const { description } = inspectElement(pick("#email"), createElementRefs());
    expect(description).toContain('placeholder="Email address"');
  });
});
