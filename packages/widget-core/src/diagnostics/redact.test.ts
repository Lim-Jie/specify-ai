import { describe, expect, it } from "vitest";

import { isSensitiveParam, redactAddresses, redactUrl } from "./redact.js";

describe("isSensitiveParam", () => {
  it.each([
    "token",
    "reset_token",
    "token_hash",
    "oobCode",
    "access-token",
    "user[token]",
    "client_secret",
    "new_password",
    "api_key",
    "email",
  ])("treats %s as sensitive, whatever its value", (name) => {
    expect(isSensitiveParam(name, "1")).toBe(true);
  });

  it.each([
    ["code", "4f1a9c0be27d"],
    ["key", "Zk3bQ9xLwRt7"],
    ["reset_key", "Zk3bQ9xLwRt7"],
    ["__clerk_ticket", "eyJhbGciOi.J9x"],
    ["code", "qwhzkdpmbvxtrjnlfgsyca"],
    ["invite", "X7K2M9QPLD"],
  ])(
    "treats %s as sensitive when its value looks like a secret",
    (name, value) => {
      expect(isSensitiveParam(name, value)).toBe(true);
    },
  );

  it.each([
    ["code", "A1"],
    ["code", "9556001234567"],
    ["key", "about-us"],
    ["code", "SKU-10234"],
    ["sortKey", "createdAt"],
    ["ticket", "4821"],
    ["postcode", "4f1a9c0be27d"],
    ["promocode", "4f1a9c0be27d"],
    ["tokenCount", "4f1a9c0be27d"],
    ["q", "4f1a9c0be27d"],
  ])("leaves %s=%s alone", (name, value) => {
    expect(isSensitiveParam(name, value)).toBe(false);
  });
});

describe("redactUrl", () => {
  it("hides the values of sensitive query parameters and keeps the rest", () => {
    expect(
      redactUrl(
        "https://api.example/auth/v1/verify?token_hash=abc&type=recovery&q=a%20b",
      ),
    ).toBe(
      "https://api.example/auth/v1/verify?token_hash=%5Bredacted%5D&type=recovery&q=a%20b",
    );
  });

  it("hides the values of sensitive parameters after the #", () => {
    expect(
      redactUrl(
        "https://app.example/callback#access_token=abc&state=/home?tab=1&refresh_token=def",
      ),
    ).toBe(
      "https://app.example/callback#access_token=%5Bredacted%5D&state=/home?tab=1&refresh_token=%5Bredacted%5D",
    );
  });

  it("hides them in the query of a route after the #", () => {
    expect(redactUrl("https://app.example/#/reset?oobCode=abc&lang=en")).toBe(
      "https://app.example/#/reset?oobCode=%5Bredacted%5D&lang=en",
    );
  });

  it("hides them in an address that a parameter holds", () => {
    const next = encodeURIComponent("/invite?token=abc&team=7");
    const hidden = encodeURIComponent("/invite?token=%5Bredacted%5D&team=7");
    expect(redactUrl(`https://app.example/login?next=${next}&lang=en`)).toBe(
      `https://app.example/login?next=${hidden}&lang=en`,
    );
  });

  it("changes nothing in an address whose secrets are hidden already", () => {
    const next = encodeURIComponent("/invite?token=abc");
    const hidden = redactUrl(
      `https://app.example/login?next=${next}&code=4f1a9c0be27d#token=abc`,
    );
    expect(hidden).not.toMatch(/abc|4f1a9c0be27d/);
    expect(redactUrl(hidden)).toBe(hidden);
  });

  it("reads an address of millions of parts", () => {
    const crafted = `https://a.example/${"?#".repeat(2_000_000)}`;
    expect(redactUrl(`${crafted}token=abc`)).toBe(
      `${crafted}token=%5Bredacted%5D`,
    );
  });

  it("leaves an anchor alone, even one named like a secret", () => {
    const href = "https://docs.example/account#password-reset";
    expect(redactUrl(href)).toBe(href);
  });

  it("returns a URL with nothing to hide as it was given", () => {
    const href = "https://shop.example/search?q=a%20b&token=#results";
    expect(redactUrl(href)).toBe(href);
  });

  it("hides a value that nests deeper than any address does", () => {
    const hidden = redactUrl(`https://a.example/?a${"=".repeat(50_000)}abc`);
    expect(hidden).not.toContain("abc");
    expect(redactUrl(hidden)).toBe(hidden);
  });

  it("returns an unparseable URL unchanged", () => {
    expect(redactUrl("http://[bad")).toBe("http://[bad");
  });
});

describe("redactAddresses", () => {
  it.each([
    [
      "a sentence",
      "GET https://api.example/me?token=abc 401, see http://a.example/#jwt=x.",
      "GET https://api.example/me?token=%5Bredacted%5D 401, see http://a.example/#jwt=%5Bredacted%5D.",
    ],
    [
      "JSON",
      '{"page":"https://a.example/?token=abc","ok":true}',
      '{"page":"https://a.example/?token=%5Bredacted%5D","ok":true}',
    ],
    [
      "JSON inside JSON",
      '{\\"page\\":\\"https://a.example/?token=abc\\"}',
      '{\\"page\\":\\"https://a.example/?token=%5Bredacted%5D\\"}',
    ],
    [
      "markup",
      '<a href="https://a.example/?id=1&amp;token=abc">',
      '<a href="https://a.example/?id=1&amp;token=%5Bredacted%5D">',
    ],
    [
      "JSON that escapes the &",
      '{"page":"https://a.example/?id=1\\u0026token=abc\\u0026step=2"}',
      '{"page":"https://a.example/?id=1\\u0026token=%5Bredacted%5D\\u0026step=2"}',
    ],
    [
      "a list in brackets",
      "(see /reset?token=abc); (/me?jwt=abc):",
      "(see /reset?token=%5Bredacted%5D); (/me?jwt=%5Bredacted%5D):",
    ],
    [
      "a relative address",
      "No route matched /reset?token=abc, nor #/new?code=reset-Secret-2",
      "No route matched /reset?token=%5Bredacted%5D, nor #/new?code=%5Bredacted%5D",
    ],
  ])("hides the secret of an address in %s", (_name, text, safe) => {
    expect(redactAddresses(text)).toBe(safe);
    expect(redactAddresses(safe)).toBe(safe);
  });

  it("leaves how an address is hidden to the caller, without what ends its sentence", () => {
    const addresses: string[] = [];
    redactAddresses("At /a?id=1, not (/b#top).", (address) => {
      addresses.push(address);
      return address;
    });
    expect(addresses).toEqual(["/a?id=1", "(/b#top"]);
  });

  it.each([
    ["one word", "a".repeat(10_000_000)],
    ["escaped parameters", "\\u0026a=1".repeat(500_000)],
    ["words", "a ".repeat(500_000)],
  ])("reads a text of millions of characters in %s", (_, long) => {
    const safe = redactAddresses(`${long} /reset?token=abc`);
    expect(safe.endsWith(" /reset?token=%5Bredacted%5D")).toBe(true);
  });

  it("leaves a text without a secret as it is", () => {
    const text =
      "Moved the token= field, see https://a.example/?id=12 (step 2)";
    expect(redactAddresses(text)).toBe(text);
  });
});
