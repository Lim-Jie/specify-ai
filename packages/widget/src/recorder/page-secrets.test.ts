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

it("hides what repeats the secret of a link", async () => {
  const { hideInLinks, readSecrets } = await load();
  expect(hideInLinks(`/invite?token=${SECRET}`)).toBe(
    "/invite?token=%5Bredacted%5D",
  );
  expect(readSecrets()?.(`Code ${SECRET}`)).toBe("Code [redacted]");
  // Too short to look for in what the page says.
  expect(hideInLinks("/join?token=abc")).toBe("/join?token=%5Bredacted%5D");
  expect(readSecrets()?.("The abc of it")).toBe("The abc of it");
});

it("hides the secret of an address in JSON, however that writes it", async () => {
  const { hideInLinks, readSecrets } = await load();
  const json =
    '{"to":"\\/invite\\/4f1a9c0be27d\\/accept?id=1\\u0026code=c81e728d9d4c"}';
  expect(hideInLinks(json)).toBe(
    '{"to":"\\/invite\\/%5Bredacted%5D\\/accept?id=1\\u0026code=%5Bredacted%5D"}',
  );
  expect(readSecrets()?.("4f1a9c0be27d c81e728d9d4c")).toBe(
    "[redacted] [redacted]",
  );
});

it("leaves words and email addresses that a link names as they are", async () => {
  const { hideInLinks, readSecrets } = await load();
  hideInLinks(`/login?auth=required&email=ana@shop.example&token=${SECRET}`);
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
