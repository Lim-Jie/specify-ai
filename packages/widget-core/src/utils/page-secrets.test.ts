import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubPage } from "../test-page.js";

const SECRET = "4f1a9c0be27d";
const HOME = "https://app.example/home";

// What it knows lasts as long as the page, so each test loads it anew.
async function load() {
  vi.resetModules();
  return import("./page-secrets.js");
}

beforeEach(() => {
  stubPage(HOME);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("watchPageAddress", () => {
  it("learns the addresses that are there for a moment, until it is stopped", async () => {
    const { hidePageSecrets, watchPageAddress } = await load();
    const visit = (secret: string) => {
      window.location.href = `${HOME}?token=${secret}`;
      window.history.replaceState(null, "", HOME);
      window.location.href = HOME;
    };
    const stop = watchPageAddress();
    visit(SECRET);
    stop();
    visit(`later-${SECRET}`);
    expect(hidePageSecrets(`${SECRET} later-${SECRET}`)).toBe(
      "[redacted] later-[redacted]",
    );
  });

  it("goes on from what the script before it knew", async () => {
    const first = await load();
    window.location.href = `${HOME}?token=${SECRET}`;
    first.watchPageAddress();
    window.location.href = HOME;

    const { hidePageSecrets, readPageRedactor, watchPageAddress } =
      await load();
    watchPageAddress(first.readPageRedactor);
    expect(hidePageSecrets(`Code ${SECRET}`)).toBe("Code [redacted]");
    expect(readPageRedactor()?.(SECRET)).toBe("[redacted]");
  });
});

it("has nothing to hide on a page without a secret", async () => {
  const { hidePageSecrets, readPageRedactor } = await load();
  expect(readPageRedactor()).toBeNull();
  expect(hidePageSecrets("Code A1")).toBe("Code A1");
});
