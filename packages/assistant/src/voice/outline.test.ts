import { MAX_RPC_PAYLOAD_BYTES } from "@workspace/voice-protocol";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createElementRefs } from "./element-refs.js";
import { readOutline } from "./outline.js";
import type { OutlineOptions } from "./outline.js";
import { byteLength, encodeReply } from "./rpc-reply.js";
import { pick, showPage } from "./test-page.js";

function read(html: string, options?: OutlineOptions) {
  showPage(html);
  return readOutline(document, createElementRefs(), options);
}

afterEach(() => vi.restoreAllMocks());

describe("readOutline", () => {
  it("names landmarks, headings, links, buttons, fields, images and texts", () => {
    const { outline, truncated } = read(`
      <header><nav aria-label="Main"><a href="/about">About</a></nav></header>
      <main>
        <h1>Everyday ceramics</h1>
        <p>Thrown by <em>hand</em>.</p>
        <img src="/mug.jpg" alt="Sora mug">
        <label for="email">Email address</label><input id="email" type="email">
        <button>Join</button>
      </main>`);
    for (const line of [
      'nav "Main"',
      'link "About"',
      "to /about",
      'heading 1 "Everyday ceramics"',
      'text "Thrown by hand."',
      'image "Sora mug"',
      'input "Email address"',
      'button "Join"',
    ]) {
      expect(outline).toContain(line);
    }
    expect(truncated).toBe(false);
  });

  it("gives an element the same ref on every read", () => {
    showPage("<a href='/a'>One</a><a href='/b'>Two</a>");
    const refs = createElementRefs();
    const first = readOutline(document, refs).outline;
    expect(readOutline(document, refs).outline).toBe(first);
    const ref = /"Two" \[(e\d+)\]/.exec(first)?.[1] ?? "";
    expect(refs.resolve(ref)).toBe(pick("a[href='/b']"));
  });

  it("leaves out hidden elements and our own interface", () => {
    const { outline } = read(`
      <p>Seen</p><p style="display:none">Hidden words</p>
      <div data-specify-widget><button>Start feedback</button></div>
      <script>secretScript()</script>`);
    expect(outline).toContain("Seen");
    expect(outline).not.toMatch(/Hidden words|Start feedback|secretScript/);
  });

  it("hides the secrets a link carries, the page's own in one to an anchor", () => {
    window.history.replaceState(null, "", "/reset?token=abc");
    const { outline } = read(
      `<a href="#top">Top</a><a href="/join?invite_token=xyz&team=7">Join</a>`,
    );
    window.history.replaceState(null, "", "/");
    expect(outline).toContain("to /reset?token=%5Bredacted%5D#top");
    expect(outline).toContain("to /join?invite_token=%5Bredacted%5D&team=7");
    expect(outline).not.toMatch(/abc|xyz/);
  });

  it("hides the secret of the page in a link that carries it under another name", () => {
    window.history.replaceState(null, "", "/invite?token=4f1a9c0be27d");
    const { outline } = read(
      `<a href="/register?invited_by=4f1a9c0be27d">Register</a>`,
    );
    window.history.replaceState(null, "", "/");
    expect(outline).toContain("to /register?invited_by=[redacted]");
  });

  it("hides the secret of the page in the options of a select", () => {
    window.history.replaceState(null, "", "/invite?token=4f1a9c0be27d");
    const { outline } = read(
      `<select><option>Seat of 4f1a9c0be27d</option></select>`,
    );
    window.history.replaceState(null, "", "/");
    expect(outline).toContain("options: Seat of [redacted]");
  });

  it("keeps only what matches a query, with what it sits in", () => {
    const { outline } = read(
      `<nav aria-label="Main"><a href="/a">About</a><a href="/s">Shop</a></nav>`,
      { query: "about" },
    );
    expect(outline).toContain('link "About"');
    expect(outline).toContain('nav "Main"');
    expect(outline).not.toContain("Shop");
  });

  describe("a form whose controls are buttons, as Radix makes them", () => {
    const FORM = `
      <label for="size">Size</label>
      <button type="button" role="combobox" id="size"><span>Large</span><svg></svg></button>
      <button type="button" role="checkbox" id="terms"><svg></svg></button>
      <label for="terms">Accept terms</label>
      <button type="button" role="switch" id="mode"><span></span></button>
      <label for="mode">Dark mode</label>`;

    it("names each control by its label, never by the value picked", () => {
      const { outline } = read(FORM);
      for (const line of [
        'select "Size"',
        'checkbox "Accept terms"',
        'switch "Dark mode"',
      ]) {
        expect(outline).toContain(line);
      }
      expect(outline).not.toContain("Large");
    });

    it("finds a control by its label", () => {
      const { outline } = read(FORM, { query: "accept terms" });
      expect(outline).toContain('checkbox "Accept terms"');
    });
  });

  it("reads the input in the box of a combobox or a one-time code, and nothing else in it", () => {
    const { outline } = read(`
      <label for="city">City</label>
      <div role="combobox">Ipoh <button aria-label="Remove Ipoh">x</button><input id="city" value="Ipoh"></div>
      <div role="combobox"><input placeholder="Search products"></div>
      <div data-input-otp-container><div>4</div><div><input aria-label="Code"></div></div>`);
    for (const line of [
      'input "City"',
      'input "Search products"',
      'input "Code"',
    ]) {
      expect(outline).toContain(line);
    }
    expect(outline).not.toMatch(/Ipoh|text/);
  });

  it("keeps the label of a control that is out of sight", () => {
    const { outline } = read(`
      <input type="radio" id="monthly" style="display: none">
      <label for="monthly">Monthly</label>`);
    expect(outline).toContain('text "Monthly"');
  });

  it("tells a modern colour the way the rest of the assistant does", () => {
    showPage('<p id="text" style="color: rgb(29, 78, 216)">Hello</p>');
    const { outline } = readOutline(document, createElementRefs(), {
      within: pick("#text"),
    });
    expect(outline).toContain("color #1D4ED8");
  });

  it("names an icon button by its text for screen readers, which it leaves out elsewhere", () => {
    showPage(`
      <button><svg></svg><span class="sr-only">Close</span></button>
      <h2 class="sr-only">Navigation</h2>`);
    // Clipped to a pixel, as the class does on a real page.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const size = this.matches(".sr-only") ? 1 : 30;
        return DOMRect.fromRect({ width: size, height: size });
      },
    );
    for (const element of document.querySelectorAll(".sr-only")) {
      (element as HTMLElement).style.overflow = "hidden";
    }
    const refs = createElementRefs();
    const found = readOutline(document, refs, { query: "close" }).outline;
    expect(found).toContain('button "Close"');
    expect(readOutline(document, refs).outline).not.toContain("Navigation");
  });

  it("keeps the text of a label that names nothing it is for", () => {
    const { outline } = read(`
      <label for="nowhere">Shipping</label>
      <label for="q">Find a product</label><input id="q" aria-label="Search">`);
    expect(outline).toContain('text "Shipping"');
    expect(outline).toContain('text "Find a product"');
    expect(outline).toContain('input "Search"');
  });

  it("says so when a query finds nothing", () => {
    const { outline } = read("<p>Text</p>", { query: "zebra" });
    expect(outline).toContain('Nothing on this page matches "zebra"');
  });
});

describe("what stays private", () => {
  const SECRETS =
    /Siti|private@|hunter2|4111|typed note|rich secret|plain secret|blocked words|masked alt|siti-nurhaliza|Private choice/;
  const PAGE = `
    <section id="all">
      <p data-specify-mask>Account of Siti</p>
      <a data-specify-mask href="/users/siti-nurhaliza">Siti</a>
      <div data-specify-mask><img alt="masked alt" src="/siti.jpg"></div>
      <button>Open <span data-specify-mask>Siti</span></button>
      <button aria-label="Message Siti"><b data-specify-mask>Siti</b></button>
      <a href="mailto:siti-nurhaliza@person.com"><b data-specify-mask>Siti</b></a>
      <svg role="img"><g data-specify-mask><title>Siti</title></g></svg>
      <div role="button"><div contenteditable="true"><img alt="Siti" src="/siti-nurhaliza.jpg"></div></div>
      <button aria-haspopup="listbox"><span>Siti</span></button>
      <div data-specify-block><p>blocked words</p></div>
      <label>Email <input type="email" value="private@person.com"></label>
      <input type="password" name="pw" value="hunter2">
      <input name="card" autocomplete="cc-number" value="4111111111111111">
      <textarea name="note">typed note</textarea>
      <select data-specify-mask name="choice"><option>Private choice</option></select>
      <select name="friend"><option data-specify-mask>Siti</option><option>Nobody</option></select>
      <div contenteditable="true">rich secret</div>
      <div contenteditable="plaintext-only">rich secret</div>
      <div contenteditable="plaintext-only"><p>plain secret</p></div>
    </section>`;

  it("never shows in the outline", () => {
    const { outline } = read(PAGE);
    expect(outline).toContain("[masked]");
    expect(outline).toContain('input "pw"');
    expect(outline).not.toMatch(SECRETS);
  });

  it("keeps the name of a form with a private field", () => {
    const { outline } = read(`
      <form aria-label="Checkout">
        <input data-specify-mask placeholder="Siti"><button>Pay</button>
      </form>`);
    expect(outline).toContain('form "Checkout"');
    expect(outline).not.toContain("Siti");
  });

  it("reads an editor as a field, whatever it holds", () => {
    const { outline } = read(`
      <div contenteditable="plaintext-only" aria-label="Note"><p>plain secret</p></div>`);
    expect(outline).toContain('input "Note"');
    expect(outline).not.toContain("plain secret");
  });

  it("tells the choices of a field, never the one made", () => {
    const { outline } = read(`
      <select name="size"><option>Small</option><option selected>Large</option></select>`);
    expect(outline).toMatch(/options: Small, Large$/);
  });

  it("never shows when reading inside one element, or searching for it", () => {
    showPage(PAGE);
    const refs = createElementRefs();
    for (const within of document.querySelectorAll("#all, #all *")) {
      expect(readOutline(document, refs, { within }).outline).not.toMatch(
        SECRETS,
      );
    }
    const { outline } = readOutline(document, refs, { query: "hunter2" });
    expect(outline).toContain("Nothing on this page matches");
  });
});

describe("the size of a read", () => {
  const entry = (index: number) => `
    <section><h2>陶器の話 ${index} "quoted" \\ back</h2>
    <p>${"ろくろと釉薬と窯の話。".repeat(30)}</p><a href="/e/${index}">読む ${index}</a></section>`;
  const longPage = (count: number) =>
    Array.from({ length: count }, (_, index) => entry(index)).join("");

  // Long pages take jsdom seconds while the other workspaces test beside it.
  it(
    "fits a reply whatever the length of the page",
    { timeout: 30_000 },
    () => {
      for (const count of [5, 40, 120, 400]) {
        const data = {
          url: `http://localhost/${"a".repeat(200)}`,
          title: "陶".repeat(100),
          ...read(longPage(count)),
        };
        const reply = encodeReply({ ok: true, data });
        expect(byteLength(reply)).toBeLessThan(MAX_RPC_PAYLOAD_BYTES);
        expect(JSON.parse(reply)).toMatchObject({ ok: true });
      }
    },
  );

  it("says what it left out", { timeout: 30_000 }, () => {
    const { outline, truncated } = read(longPage(400));
    expect(truncated).toBe(true);
    expect(outline).toMatch(/\d+ more elements are not shown/);
    expect(outline).toContain("Not shown: ");
  });
});
