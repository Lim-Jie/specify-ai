import { afterEach, describe, expect, it, vi } from "vitest";

import { createPageRedactor } from "./page-redactor.js";

const SECRET = "4f1a9c0be27d";

function visit(href: string, loadedAt = href) {
  const performance = { getEntriesByType: () => [{ name: loadedAt }] };
  vi.stubGlobal("window", { location: { href }, performance });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createPageRedactor", () => {
  it("has nothing to do while the page has had no secret in its address", () => {
    visit("https://shop.example/product?code=A1#care");
    expect(createPageRedactor()()).toBeNull();
  });

  it.each([
    ["a hidden field", SECRET, "[redacted]"],
    [
      "a link to another page",
      `https://app.example/register?token=${SECRET}`,
      "https://app.example/register?token=[redacted]",
    ],
    [
      "a request that reports the visit",
      `/collect?dl=${encodeURIComponent(`/reset?token=${SECRET}`)}`,
      `/collect?dl=${encodeURIComponent("/reset?token=")}[redacted]`,
    ],
  ])("hides the secret in %s", (_name, text, safe) => {
    visit(`https://app.example/reset?token=${SECRET}&step=2`);
    expect(createPageRedactor()()?.(text)).toBe(safe);
  });

  it("hides a short secret with the query it stands in, and leaves the word alone", () => {
    visit("https://app.example/reset?token=abc&step=2#code=xyz");
    expect(
      createPageRedactor()()?.('"/reset?token=abc&step=2#top" and abc'),
    ).toBe('"/reset?token=%5Bredacted%5D&step=2#top" and abc');
  });

  it("still knows a secret the site has taken off its address", () => {
    visit(`https://app.example/callback?code=${SECRET}`);
    const redactor = createPageRedactor();
    redactor();
    visit("https://app.example/home");
    expect(redactor()?.(`code ${SECRET}`)).toBe("code [redacted]");
  });

  it("hides a whole query the same way after the site has changed it", () => {
    visit(`https://app.example/reset?token=${SECRET}&specify`);
    const redactor = createPageRedactor();
    redactor();
    visit(`https://app.example/reset?token=${SECRET}`);
    expect(redactor()?.(`/reset?token=${SECRET}#top`)).toBe(
      "/reset?token=%5Bredacted%5D#top",
    );
  });

  it("knows the secret of the address the page was loaded with", () => {
    visit(
      "https://app.example/home",
      `https://app.example/callback?code=${SECRET}`,
    );
    expect(createPageRedactor()()?.(SECRET)).toBe("[redacted]");
  });

  it.each(["48210573", "sunflower"])(
    "hides %s elsewhere too when its name says it is a secret",
    (secret) => {
      visit(`https://app.example/reset?token=${secret}`);
      expect(createPageRedactor()()?.(`value ${secret}`)).toBe(
        "value [redacted]",
      );
    },
  );

  it("hides all of a secret that starts with another one", () => {
    visit(`https://app.example/#token=${SECRET}&refresh_token=${SECRET}WXYZ`);
    expect(createPageRedactor()()?.(`${SECRET}WXYZ ${SECRET}`)).toBe(
      "[redacted] [redacted]",
    );
  });

  it("knows the secret of another window it is asked about", () => {
    visit("https://app.example/home");
    const redactor = createPageRedactor();
    expect(redactor()).toBeNull();
    const { window: home } = globalThis;
    visit(`https://app.example/invite?token=${SECRET}`);
    const { window: copy } = globalThis;
    vi.stubGlobal("window", home);
    expect(redactor(copy)?.(SECRET)).toBe("[redacted]");
    expect(redactor()?.(SECRET)).toBe("[redacted]");
  });

  it("still knows an old secret after many addresses that carry one", () => {
    visit(`https://app.example/map?token=${SECRET}`);
    const redactor = createPageRedactor();
    redactor();
    for (let x = 0; x < 200; x += 1) {
      visit(`https://app.example/map?token=other-${SECRET}&x=${x}`);
      redactor();
    }
    expect(redactor()?.(`${SECRET} /map?token=other-${SECRET}&x=199`)).toBe(
      "[redacted] /map?token=%5Bredacted%5D&x=199",
    );
  });

  it("keeps the secrets of the load address and of the latest ones only", () => {
    const loadedAt = `https://app.example/?token=${SECRET}`;
    visit(loadedAt);
    const redactor = createPageRedactor();
    redactor();
    for (let x = 1000; x < 2000; x += 1) {
      visit(`https://app.example/map?signature=rolling-${x}`, loadedAt);
      redactor();
    }
    expect(
      redactor()?.(`${SECRET} rolling-1999 rolling-1900 rolling-1000`),
    ).toBe("[redacted] [redacted] [redacted] rolling-1000");
  });

  it("finds a secret with characters JSON escapes inside a JSON text", () => {
    visit(
      `https://app.example/reset?password=${encodeURIComponent('a"b\\c12345\\')}`,
    );
    const redact = createPageRedactor()();
    const text = JSON.stringify({ value: 'a"b\\c12345\\' });
    expect(redact?.(text)).toBe('{"value":"[redacted]"}');
  });

  it("puts nothing back for a replacement pattern in the address", () => {
    visit("https://app.example/#/$&/x?token=abc");
    expect(createPageRedactor()()?.("#/$&/x?token=abc")).toBe(
      "#/$&/x?token=%5Bredacted%5D",
    );
  });
});
