import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { stubPage } from "../test-page.js";

const SECRET = "4f1a9c0be27d";

// What it knows lasts as long as the page, so each test loads it anew.
async function load() {
  vi.resetModules();
  const secrets = await import("./page-secrets.js");
  return {
    ...secrets,
    learnLink: (address: string) => secrets.hideInAttribute(address, true),
    /** The text of an event, as it leaves the page. */
    hide: (text: string) => secrets.hideKnownSecrets({ text }).text,
  };
}

beforeEach(() => {
  stubPage();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("has nothing to hide on a page without a secret", async () => {
  const { hideKnownSecrets, learnLink } = await load();
  expect(learnLink("/orders/12?page=2#top")).toBe("/orders/12?page=2#top");
  const event = { text: "Order 12" };
  expect(hideKnownSecrets(event)).toBe(event);
});

it("hides what repeats the secret of a link", async () => {
  const { hide, learnLink } = await load();
  expect(learnLink(`/invite?token=${SECRET}`)).toBe(
    "/invite?token=%5Bredacted%5D",
  );
  expect(hide(`Code ${SECRET}`)).toBe("Code [redacted]");
  // Too short to look for in what the page says.
  expect(learnLink("/join?token=abc")).toBe("/join?token=%5Bredacted%5D");
  expect(hide("The abc of it")).toBe("The abc of it");
});

it("hides the secret of an address in JSON, however that writes it", async () => {
  const { hide, learnLink } = await load();
  const json =
    '{"to":"\\/invite\\/4f1a9c0be27d\\/accept?id=1\\u0026code=c81e728d9d4c"}';
  expect(learnLink(json)).toBe(
    '{"to":"\\/invite\\/%5Bredacted%5D\\/accept?id=1\\u0026code=%5Bredacted%5D"}',
  );
  expect(hide("4f1a9c0be27d c81e728d9d4c")).toBe("[redacted] [redacted]");
});

it("leaves words and email addresses that a link names as they are", async () => {
  const { hide, learnLink } = await load();
  learnLink(`/login?auth=required&email=ana@shop.example&token=${SECRET}`);
  const text = "A name is required, write to ana@shop.example";
  expect(hide(text)).toBe(text);
});

it("hides the secret of an address without learning it when it is told so", async () => {
  const { hide, hideInAttribute } = await load();
  expect(hideInAttribute(`/site.css?signature=${SECRET}`, false)).toBe(
    "/site.css?signature=%5Bredacted%5D",
  );
  expect(hide(SECRET)).toBe(SECRET);
});

it("leaves what a replay loads whole, though a link names it too", async () => {
  const { hideKnownSecrets, learnLink } = await load();
  const image = `/cat.png?signature=${SECRET}`;
  learnLink(image);
  const loaded = {
    src: image,
    srcset: `${image} 2x`,
    poster: image,
    _cssText: `a { background: url("${image}") }`,
    style: { "background-image": `url(${image})` },
  };
  expect(hideKnownSecrets(loaded)).toEqual(loaded);
  expect(hideKnownSecrets({ ...loaded, alt: image, title: SECRET })).toEqual({
    ...loaded,
    alt: "/cat.png?signature=[redacted]",
    title: "[redacted]",
  });
});

it("hides the secrets of the page, of its frames and of its links together", async () => {
  stubPage(`https://app.example/reset?token=page-${SECRET}`);
  const { hide, learnLink, watchFrame } = await load();
  const page = window;
  stubPage(`https://app.example/frame?token=frame-${SECRET}`);
  watchFrame(window);
  vi.stubGlobal("window", page);
  learnLink(`/invite?token=link-${SECRET}`);
  expect(hide(`page-${SECRET} frame-${SECRET} link-${SECRET} public`)).toBe(
    "[redacted] [redacted] [redacted] public",
  );
});

it("hides what the Widget knew before the recorder came", async () => {
  const { hide, knownSecrets, watchPage } = await load();
  watchPage(() => [[SECRET, "[redacted]"]]);
  expect(hide(`Code ${SECRET}`)).toBe("Code [redacted]");
  // For the next page too, which nobody else tells.
  expect(knownSecrets().secrets).toEqual([[SECRET, "[redacted]"]]);
});

it("hides what an earlier page of the same Recording knew", async () => {
  stubPage(`https://app.example/reset?token=page-${SECRET}`);
  const first = await load();
  first.watchPage();
  first.learnLink(`/invite?token=link-${SECRET}`);
  const { secrets, linkSecrets } = first.knownSecrets();
  expect(secrets).toContainEqual([`page-${SECRET}`, "[redacted]"]);
  expect(linkSecrets).toEqual([[`link-${SECRET}`, "[redacted]"]]);

  stubPage("https://app.example/second");
  const { hideKnownSecrets } = await load();
  const events = [{ text: `page-${SECRET} link-${SECRET}` }, { text: "Next" }];
  expect(hideKnownSecrets(events)).toBe(events);
  expect(hideKnownSecrets(events, [...secrets, ...linkSecrets])).toEqual([
    { text: "[redacted] [redacted]" },
    { text: "Next" },
  ]);
});

it("looks in each text for those an earlier page left that are there, however many", async () => {
  const { hideKnownSecrets } = await load();
  const events = Array.from({ length: 100 }, (_, id) => ({
    text: `row ${id} says "${SECRET}"`,
  }));
  const texts = [
    // Both ways it is written, as `knownSecrets` has them.
    `"${SECRET}"`,
    `\\"${SECRET}\\"`,
    ...Array.from({ length: 1_000 }, (_, at) => `${at}-c81e728d9d4c`),
  ];
  const secrets = texts.map((text): [string, string] => [text, "[redacted]"]);
  const search = vi.spyOn(String.prototype, "replaceAll");
  const safe = hideKnownSecrets(events, secrets);
  const searches = search.mock.calls.length;
  search.mockRestore();
  expect(safe.at(-1)).toEqual({ text: "row 99 says [redacted]" });
  expect(searches).toBeLessThan(3 * events.length);
});

it("still knows the secret of the page among many links that have one", async () => {
  stubPage(`https://app.example/reset?token=page-${SECRET}`);
  const { hide, learnLink } = await load();
  for (let file = 0; file < 1_000; file += 1) {
    expect(learnLink(`/file?signature=${file}-${SECRET}`)).not.toContain(
      SECRET,
    );
  }
  expect(hide(`page-${SECRET} 999-${SECRET}`)).toBe("[redacted] [redacted]");
});
