import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { stubPage } from "../test-page.js";

const SECRET = "4f1a9c0be27d";

// What it knows lasts as long as the page, so each test loads it anew.
async function load() {
  vi.resetModules();
  return import("./page-secrets.js");
}

beforeEach(() => {
  stubPage();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("has nothing to hide on a page without a secret", async () => {
  const { hideInLinks, readSecrets } = await load();
  expect(hideInLinks("/orders/12?page=2#top")).toBe("/orders/12?page=2#top");
  expect(readSecrets()).toBeNull();
});

it("hides what repeats the secret of a link, however short it is", async () => {
  const { hideInLinks, readSecrets } = await load();
  expect(hideInLinks(`/invite?token=${SECRET}`)).toBe(
    "/invite?token=%5Bredacted%5D",
  );
  hideInLinks("/join?token=abc");
  expect(readSecrets()?.(`Code ${SECRET}, /join?token=abc, abc`)).toBe(
    "Code [redacted], /join?token=%5Bredacted%5D, abc",
  );
});

it("leaves words and email addresses that a link names as they are", async () => {
  const { hideInLinks, readSecrets } = await load();
  hideInLinks("/login?auth=required&email=ana@shop.example");
  const text = "A name is required, write to ana@shop.example";
  expect(readSecrets()?.(text)).toBe(text);
});

it("hides the secrets of the page, of its frames and of its links together", async () => {
  stubPage(`https://app.example/reset?token=page-${SECRET}`);
  const { hideInLinks, learnFrame, readSecrets } = await load();
  const page = window;
  stubPage(`https://app.example/frame?token=frame-${SECRET}`);
  learnFrame(window);
  vi.stubGlobal("window", page);
  hideInLinks(`/invite?token=link-${SECRET}`);
  expect(
    readSecrets()?.(`page-${SECRET} frame-${SECRET} link-${SECRET} public`),
  ).toBe("[redacted] [redacted] [redacted] public");
});

it("still knows the secret of the page among many links that have one", async () => {
  stubPage(`https://app.example/reset?token=page-${SECRET}`);
  const { hideInLinks, readSecrets } = await load();
  for (let file = 0; file < 1_000; file += 1) {
    expect(hideInLinks(`/file?signature=${file}-${SECRET}`)).not.toContain(
      SECRET,
    );
  }
  expect(readSecrets()?.(`page-${SECRET} 999-${SECRET}`)).toBe(
    "[redacted] [redacted]",
  );
});
