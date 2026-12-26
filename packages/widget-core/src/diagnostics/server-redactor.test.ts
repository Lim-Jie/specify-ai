import { describe, expect, it } from "vitest";

import {
  createServerRedactor,
  holdsSecret,
  isSecretInWords,
  mapTexts,
  withoutSecretsInLog,
  withoutSecretsInWords,
} from "./server-redactor.js";

describe("holdsSecret", () => {
  const secret = "https://app.example/reset?step=1&token=abc";
  const hidden = "https://app.example/reset?step=1&token=%5Bredacted%5D";

  it.each([
    ["whole", secret],
    ["hidden", hidden],
    ["hidden and decoded", decodeURIComponent(hidden)],
    [
      "hidden in an address it holds",
      `https://app.example/login?next=${encodeURIComponent(hidden)}`,
    ],
  ])("knows a secret that is %s", (_, address) => {
    expect(holdsSecret(address)).toBe(true);
  });

  it("finds none in an address without one", () => {
    expect(holdsSecret("https://app.example/reset?step=1#redacted")).toBe(
      false,
    );
  });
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

describe("createServerRedactor", () => {
  it("hides the secret of an address in what repeats it", () => {
    const secrets = createServerRedactor();
    secrets.learn("https://app.example/reset?token=4f1a9c0be27d&step=2");
    expect(
      secrets.redactor()?.("4f1a9c0be27d /reset?token=4f1a9c0be27d&step=2#top"),
    ).toBe("[redacted] /reset?token=%5Bredacted%5D&step=2#top");
  });

  it("hides a value that is not looked for alone with its query only", () => {
    const secrets = createServerRedactor();
    secrets.learn("https://app.example/login?auth=required", isSecretInWords);
    expect(
      secrets.redactor()?.("A name is required at /login?auth=required"),
    ).toBe("A name is required at /login?auth=%5Bredacted%5D");
  });
});

describe("mapTexts", () => {
  it("maps each text with the name it stands under, and nothing else", () => {
    const value = { href: "a", list: ["b", 7, null, { alt: "c" }] };
    expect(mapTexts(value, (text, key) => `${key}:${text}`)).toEqual({
      href: "href:a",
      list: ["list:b", 7, null, { alt: "alt:c" }],
    });
  });

  it("keeps every name of an object, and maps many of them in time", () => {
    const value = JSON.parse('{"__proto__":"a","b":"a"}') as object;
    expect(JSON.stringify(mapTexts(value, () => "x"))).toBe(
      '{"__proto__":"x","b":"x"}',
    );
    const many = Object.fromEntries(
      Array.from({ length: 50_000 }, (_, i) => [`name ${i}`, "a"]),
    );
    expect(Object.values(mapTexts(many, () => "x"))[49_999]).toBe("x");
  });

  it("gives the value itself back when no text changes", () => {
    const value = { a: ["b", { c: 1.5 }], d: undefined };
    expect(mapTexts(value, (text) => text)).toBe(value);
    expect(mapTexts(undefined, () => "x")).toBeUndefined();
  });
});

it("withoutSecretsInLog hides those of each address, and what repeats them", () => {
  const secrets = createServerRedactor();
  secrets.learn("https://app.example/reset?token=4f1a9c0be27d");
  const log = ["GET /me?jwt=abc 401", "4f1a9c0be27d", 7];
  expect(withoutSecretsInLog(log, secrets.redactor())).toEqual([
    "GET /me?jwt=%5Bredacted%5D 401",
    "[redacted]",
    7,
  ]);
  expect(withoutSecretsInLog("/me?jwt=abc", null)).toBe(
    "/me?jwt=%5Bredacted%5D",
  );
  // As Go writes an address in JSON.
  expect(
    withoutSecretsInLog(['{"at":"/reset?step=1\\u0026token=abc"}'], null),
  ).toEqual(['{"at":"/reset?step=1\\u0026token=%5Bredacted%5D"}']);
});

describe("withoutSecretsInWords", () => {
  const PAGE = "https://app.example/reset?token=4f1a9c0be27d&step=2";
  const HIDDEN = "https://app.example/reset?token=%5Bredacted%5D&step=2";

  it.each([
    ["the page's address", `See ${PAGE}.`, `See ${HIDDEN}.`],
    ["the secret alone", "It shows 4f1a9c0be27d", "It shows [redacted]"],
  ])("hides %s", (_, text, safe) => {
    expect(withoutSecretsInWords(text, PAGE)).toBe(safe);
  });

  it.each([
    ["the page's address", `See ${PAGE}, please`, `See ${HIDDEN}, please`],
    [
      "one with another secret",
      "https://app.example/reset?token=abc",
      "https://app.example/reset?token=%5Bredacted%5D",
    ],
    [
      "one in brackets",
      "[here](https://app.example/reset?token=abc)",
      "[here](https://app.example/reset?token=%5Bredacted%5D)",
    ],
    [
      "one without the site",
      "(/reset?token=abc) or ?token=abc",
      "(/reset?token=%5Bredacted%5D) or ?token=%5Bredacted%5D",
    ],
    [
      "one with words right after it",
      "打开https://app.example/reset?token=abc后按钮没有反应。",
      "打开https://app.example/reset?token=%5Bredacted%5D后按钮没有反应。",
    ],
    [
      "one with a letter of its own before the secret",
      "https://app.example/reset?q=é&token=abc",
      "https://app.example/reset?q=é&token=%5Bredacted%5D",
    ],
    [
      "one that is its own link",
      "[https://app.example/reset?token=abc](https://app.example/reset?token=abc) fails",
      "[https://app.example/reset?token=%5Bredacted%5D](https://app.example/reset?token=%5Bredacted%5D) fails",
    ],
    [
      "one in a table",
      "|https://app.example/reset?token=abc|broken|",
      "|https://app.example/reset?token=%5Bredacted%5D|broken|",
    ],
    [
      "one that another site passes on",
      `https://mail.example/go?url=${encodeURIComponent("https://app.example/reset?token=abc")}`,
      `https://mail.example/go?url=${encodeURIComponent("https://app.example/reset?token=%5Bredacted%5D")}`,
    ],
  ])("hides %s once the page's own is hidden", (_, text, safe) => {
    expect(withoutSecretsInWords(text, HIDDEN)).toBe(safe);
    expect(withoutSecretsInWords(safe, HIDDEN)).toBe(safe);
  });

  it.each([
    ["https://app.example/?token=%5Bredacted%5D", "https://app.example"],
    ["https://app.example/invite/?token=%5Bredacted%5D", "/invite"],
    ["https://app.example/invite?token=%5Bredacted%5D", "/invite/"],
    [
      "https://www.app.example/reset?token=%5Bredacted%5D",
      "//app.example/reset",
    ],
    [
      "https://app.example/reset?token=%5Bredacted%5D",
      "//www.App.example/reset",
    ],
    [
      "https://app.example/caf%C3%A9?token=%5Bredacted%5D",
      "//app.example/café",
    ],
  ])("knows the page %s as %s", (page, address) => {
    expect(withoutSecretsInWords(`${address}?token=abc`, page)).toBe(
      `${address}?token=%5Bredacted%5D`,
    );
  });

  it("hides a secret that is not in the letters of an address", () => {
    const page = "https://app.example/reset?password=p%C3%A4sswort1&step=2";
    expect(
      withoutSecretsInWords(
        "Try /reset?password=pässwort1 and pässwort1",
        page,
      ),
    ).toBe("Try /reset?password=%5Bredacted%5D and [redacted]");
  });

  it.each([
    "https://other.example/reset?token=abc",
    "https://app.example/invite?token=abc",
    "Is a token required?",
  ])("leaves %s as it was written", (text) => {
    expect(withoutSecretsInWords(text, PAGE)).toBe(text);
  });

  it("leaves a link to another page of a site whose first page has the secret", () => {
    const text = "See https://app.example/invite?token=abc";
    expect(withoutSecretsInWords(text, "https://app.example/?token=xyz")).toBe(
      text,
    );
  });

  it("leaves words and an email address that the page's own repeats", () => {
    const page =
      "https://app.example/login?auth=required&email=ana@shop.example";
    const text = "The field is required, write to ana@shop.example";
    expect(withoutSecretsInWords(text, page)).toBe(text);
  });

  it("changes nothing on a page without a secret", () => {
    const text = "See https://app.example/reset?token=abc";
    expect(withoutSecretsInWords(text, "https://app.example/reset")).toBe(text);
    expect(withoutSecretsInWords(text, null)).toBe(text);
  });
});
