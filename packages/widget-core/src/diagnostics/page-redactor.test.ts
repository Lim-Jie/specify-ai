import { afterEach, describe, expect, it, vi } from "vitest";

import { createPageRedactor } from "./page-redactor.js";

const SECRET = "4f1a9c0be27d";

function visit(href: string) {
  vi.stubGlobal("window", { location: { href } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      {
        name: `https://app.example/callback?code=${SECRET}`,
      } as PerformanceEntry,
    ]);
    visit("https://app.example/home");
    expect(createPageRedactor()()?.(SECRET)).toBe("[redacted]");
  });

  it("finds a secret with characters JSON escapes inside a JSON text", () => {
    visit(
      `https://app.example/reset?password=${encodeURIComponent('a"b\\c12345')}`,
    );
    const redact = createPageRedactor()();
    const text = JSON.stringify({ value: 'a"b\\c12345' });
    expect(redact?.(text)).toBe('{"value":"[redacted]"}');
  });

  it("puts nothing back for a replacement pattern in the address", () => {
    visit("https://app.example/#/$&/x?token=abc");
    expect(createPageRedactor()()?.("#/$&/x?token=abc")).toBe(
      "#/$&/x?token=%5Bredacted%5D",
    );
  });
});
