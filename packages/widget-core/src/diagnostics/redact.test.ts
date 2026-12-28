import { describe, expect, it } from "vitest";

import {
  isSecretInWords,
  isSensitiveParam,
  redactAddresses,
  redactUrl,
} from "./redact.js";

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
    ["state", "eyJhbGciOi.not-a-jwt"],
  ])("leaves %s=%s alone", (name, value) => {
    expect(isSensitiveParam(name, value)).toBe(false);
  });
});

const JWT =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_w";

it("takes a signed token for a secret, whatever its parameter is called", () => {
  expect(isSensitiveParam("state", JWT)).toBe(true);
});

describe("isSecretInWords", () => {
  it.each([
    "4f1a9c0be27d",
    "48210573",
    "SKU-10234",
    "p@ssw0rd!",
    "aGVsbG9Xb3JsZA",
  ])("takes %s for the secret", (value) => {
    expect(isSecretInWords(value)).toBe(true);
  });

  it.each([
    "required",
    "Required",
    "password",
    "resetPassword",
    "ana@shop.example",
  ])("leaves %s to the person who wrote it", (value) => {
    expect(isSecretInWords(value)).toBe(false);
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

  it("reads an address of a million parts", () => {
    const crafted = `https://a.example/${"?#".repeat(500_000)}`;
    expect(redactUrl(`${crafted}token=abc`)).toBe(
      `${crafted}token=%5Bredacted%5D`,
    );
  });

  // Each word of these can be read in two ways, and the end fits none.
  it.each(["1-", "Abc-", "12."])(
    "reads a part of a path made of %s in time",
    (word) => {
      const part = `${word.repeat(10_000)}a1b2c3d4`;
      expect(redactUrl(`/results/${part}`)).toBe(`/results/${part}`);
      expect(redactUrl(`/reset/${part}`)).toBe("/reset/%5Bredacted%5D");
    },
  );

  it("reads the parts before a parameter of a path in time", () => {
    const crafted = `https://a.example/#${"/a".repeat(100_000)}=a=b`;
    expect(redactUrl(crafted)).toBe(crafted);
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

  it.each([
    "/invite/4f1a9c0be27d4f1a",
    "/reset-password/Zk3bQ9xLwRt7",
    "/accounts/reset/MQ/set-4f1a9c0be27d",
    "/account/activate/MTI/c81e728d9d4c2f636f06",
    "/activate-account/c81e728d9d4c2f636f06",
    "/login/4f1a9c0be27d4f1a",
    "/auth/4f1a9c0be27d4f1a?team=7",
    "/reset-token/4f1a9c0be27d4f1a",
    "/pin-reset/4f1a9c0be27d4f1a",
    "/otp-reset/4f1a9c0be27d4f1a",
    "/app-reset/4f1a9c0be27d4f1a",
    "/webhook-secret/4f1a9c0be27d4f1a",
    "/invite;lang=en/4f1a9c0be27d4f1a",
    "/shop;lang=en/token=4f1a9c0be27d4f1a",
    "/invite/Zk3bQ9%2FxLwRt7a%2B9dE2%2FfG4hJ==",
    "/api-key/4f1a9c0be27d4f1a",
    "/client-secret/4f1a9c0be27d4f1a",
    "/invite/ABCD-1234-EFGH",
    "/email/verify/42/c81e728d9d4c2f636f067f89cc14862c",
    "/verify_email/X7K2M9QPLD",
    "/join/Ab3dEf7hIj9k",
    "/magic-link/018f3c1e-8b7a-7c3d-9e2f-1a2b3c4d5e6f",
    "/unsubscribe/aGVsbG9Xb3JsZA",
    "/unsubscribe/YW5hQHNob3AuZXhhbXBsZQ%3D%3D",
    "https://app.example/invites/4f1a9c0be27d4f1a/accept?team=7#top",
    "#/invite/4f1a9c0be27d4f1a",
    `/s/${JWT}`,
    "/invite%2F4f1a9c0be27d4f1a",
    "/shop;b%2Finvite%2FZk3bQ9xLwRt7==",
    "#/shop;v=1;token=ab\\4f1a9c0be27d4f1a",
    "/orders;v=2;jsessionid=4F1A9C0B/items?page=2",
    "https://shop.example/orders;jsessionid=4F1A9C0B",
  ])("hides the secret in the path of %s", (address) => {
    const safe = redactUrl(address);
    const marks = address.includes("invite%2F")
      ? /(%2F)/
      : /([/?#;]|=(?=[\w%]))/;
    const parts = address.split(marks);
    const kept = safe.split(marks);
    // That part alone, so the address still says which page it is.
    const changed = kept.filter((part, at) => part !== parts[at]);
    expect(changed).toEqual(["%5Bredacted%5D"]);
    expect(kept).toHaveLength(parts.length);
    expect(redactUrl(safe)).toBe(safe);
  });

  it.each([
    "https://shop.example/products/iphone-15-pro-max-256gb",
    "https://shop.example/orders/9f8b7c6d-1a2b-4c3d-8e4f-5a6b7c8d9e0f",
    "https://git.example/org/repo/commit/d37bf8f0c81e728d9d4c2f636f067f89",
    "https://blog.example/2026/12/27/how-we-reset-passwords",
    "https://docs.example/guides/password/reset-your-password",
    "https://docs.example/invite/getting-started-2026",
    "https://docs.example/verify/UserGuide_v2.1.html",
    "https://app.example/reset/step-2",
    "https://app.example/invite/12345678",
    "https://app.example/confirm/SKU-10234",
    "https://4f1a9c0be27d.app.example/invite",
    "https://id.example/join/Straßenbahn-Köln",
    "https://id.example/invite/%E6%8B%9B%E5%BE%85%E7%8A%B6%E3%81%AE%E6%9B%B8%E3%81%8D%E6%96%B9",
    "/_next/static/chunks/4f1a9c0be27d.js",
    "https://app.example/preset/Zk3bQ9xLwRt7",
    "https://app.example/screenshot-preset/Zk3bQ9xLwRt7",
    "https://app.example/auth/users/9f8b7c6d-1a2b-4c3d-8e4f-5a6b7c8d9e0f",
    "https://app.example/auth/users%2F9f8b7c6d-1a2b-4c3d-8e4f-5a6b7c8d9e0f",
    "https://shop.example/brands/victorias-secret/bras/B07XJ8C8F5",
    "https://scan.example/token/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    "https://shop.example/orders;v=2;sort=asc/items",
    "https://shop.example/orders;v=2/state%3Dnew==",
  ])("leaves the path of %s alone", (address) => {
    expect(redactUrl(address)).toBe(address);
  });

  it.each([";v=1;", ";v=1/"])(
    "hides the rest of a secret in %stoken= that has a `/` of its own",
    (before) => {
      expect(
        redactUrl(`/shop${before}token=Zk3bQ9/xLwRt7a9dE2/items?page=2`),
      ).toBe(`/shop${before}token=%5Bredacted%5D/%5Bredacted%5D/items?page=2`);
    },
  );

  it.each(["jsessionid", "sid", "email"])(
    "keeps the page after a hidden %s",
    (name) => {
      const page = "9f8b7c6d-1a2b-4c3d-8e4f-5a6b7c8d9e0f";
      expect(redactUrl(`/orders;v=1;${name}=4F1A9C0B/${page}`)).toBe(
        `/orders;v=1;${name}=%5Bredacted%5D/${page}`,
      );
    },
  );

  it("writes a hidden part of a path one way", () => {
    const hidden = "https://app.example/invite/%5Bredacted%5D/accept?team=7";
    expect(redactUrl(decodeURIComponent(hidden))).toBe(hidden);
  });

  it("hides the secret in a path that a parameter holds", () => {
    const next = encodeURIComponent("/invite/4f1a9c0be27d4f1a");
    const hidden = encodeURIComponent("/invite/%5Bredacted%5D");
    expect(redactUrl(`/login?next=${next}`)).toBe(`/login?next=${hidden}`);
  });

  it.each([
    ["/invite?token=4f1a9c0be27d", "/invite?token=%5Bredacted%5D"],
    ["/invite/4f1a9c0be27d", "/invite/%5Bredacted%5D"],
  ])("hides the secret of %s that a part of a path holds", (address, safe) => {
    for (const page of [
      "https://app.example/login;lang=en;returnUrl=",
      "/#/login;lang=en;returnUrl=",
      "/login;lang=en/next=",
      "/login;lang%2Fnext=",
    ]) {
      expect(redactUrl(`${page}${encodeURIComponent(address)}/now?a=b`)).toBe(
        `${page}${encodeURIComponent(safe)}/now?a=b`,
      );
    }
  });

  it.each(["https://app.example/go/", "/shop;lang=en/go/"])(
    "hides the secret of an address that is a part of %s",
    (page) => {
      const address = encodeURIComponent("https://b.example/me?token=abc");
      const safe = redactUrl(`${page}${address}/now`);
      expect(safe).toBe(
        `${page}${encodeURIComponent("https://b.example/me?token=%5Bredacted%5D")}/now`,
      );
      expect(redactUrl(safe)).toBe(safe);
    },
  );

  it("hides an encoded parameter whose value ends as base64 does", () => {
    expect(redactUrl("/shop;v=1/token%3DZk3bQ9xLwRt7==")).toBe(
      "/shop;v=1/token%3D%255Bredacted%255D",
    );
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
      "JSON that escapes the /",
      '{"page":"https:\\/\\/a.example\\/invite\\/4f1a9c0be27d4f1a"}',
      '{"page":"https:\\/\\/a.example\\/invite\\/%5Bredacted%5D"}',
    ],
    [
      "JSON that escapes the / after it",
      '{"page":"\\/invite\\/4f1a9c0be27d4f1a\\/accept"}',
      '{"page":"\\/invite\\/%5Bredacted%5D\\/accept"}',
    ],
    [
      "a path",
      "GET /api/invites/4f1a9c0be27d4f1a 404, then w-1/2 and 12/27/2026",
      "GET /api/invites/%5Bredacted%5D 404, then w-1/2 and 12/27/2026",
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
    ["a path", "/reset/a-1".repeat(50_000)],
    ["an escaped path", "\\/reset\\/a-1".repeat(50_000)],
    ["words", "a ".repeat(500_000)],
  ])("reads a very long text in %s", (_, long) => {
    const safe = redactAddresses(`${long} /reset?token=abc`);
    expect(safe.endsWith(" /reset?token=%5Bredacted%5D")).toBe(true);
  });

  it("leaves a text without a secret as it is", () => {
    const text =
      "Moved the token= field, see https://a.example/?id=12 (step 2)";
    expect(redactAddresses(text)).toBe(text);
  });
});
