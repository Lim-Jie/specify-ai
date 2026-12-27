import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { captureNarratedPage } from "./narrated-page-capture.js";
import type { NarratedSecrets, NarratedStore } from "./narrated-store.js";
import { hideInAttribute, watchPage } from "./page-secrets.js";
import { stubPage } from "../test-page.js";

const SECRET = "4f1a9c0be27d";

let stopWatching: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  stubPage();
  Object.assign(window, {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  stopWatching = watchPage();
});

afterEach(() => {
  stopWatching();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Records the page, and answers with every secret the store was given. */
function capture() {
  const written: NarratedSecrets[] = [];
  const appendEvents: NarratedStore["appendEvents"] = async (_, known) => {
    if (known) written.push(known);
    return true;
  };
  captureNarratedPage({
    store: { appendEvents } as Partial<NarratedStore> as NarratedStore,
    page: {
      narrate: () => vi.fn(),
      take: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(),
    },
    recording: {
      recordingId: "rec-1",
      pageUrl: "https://shop.example/cart",
      startedAt: Date.now(),
      maxDurationSeconds: 300,
    },
    diagnostics: null,
    onLimit: vi.fn(),
    onFailure: vi.fn(),
    now: Date.now,
  });
  return (list: keyof NarratedSecrets) =>
    written.flatMap((known) => known[list].map(([text]) => text));
}

function visit(address: string) {
  window.location.href = `https://shop.example${address}`;
  window.history.pushState(null, "", address);
}

it("keeps each secret once, and that of a link again once the page opens it", async () => {
  const given = capture();
  const link = `/invite?token=${SECRET}`;
  const times = (list: keyof NarratedSecrets) =>
    given(list).filter((text) => text === SECRET).length;

  hideInAttribute(link, true);
  await vi.advanceTimersByTimeAsync(2_000);
  expect([times("linkSecrets"), times("secrets")]).toEqual([1, 0]);

  visit(link);
  await vi.advanceTimersByTimeAsync(2_000);
  expect([times("linkSecrets"), times("secrets")]).toEqual([1, 1]);
});

it("gives nothing again while the page stays as it is", async () => {
  const earlier = Array.from({ length: 300 }, (_, at): [string, string] => [
    `earlier-${at}`,
    "[redacted]",
  ]);
  // The Widget and the recorder know the same ones.
  watchPage(() => [...earlier, ...earlier]);
  const given = capture();
  await vi.advanceTimersByTimeAsync(10_000);

  const secrets = given("secrets");
  expect(secrets).toContain("earlier-0");
  expect(secrets).toHaveLength(new Set(secrets).size);
});

it("gives a secret again that stays in an address the page keeps changing", async () => {
  const given = capture();
  for (let at = 0; at < 600; at += 1) {
    visit(`/invite?token=${SECRET}&signature=rolling-${at}`);
    await vi.advanceTimersByTimeAsync(1_000);
  }

  const secrets = given("secrets");
  expect(secrets.length).toBeGreaterThan(1_000);
  // The store keeps the latest thousand.
  expect(secrets.slice(-1_000)).toContain(SECRET);
  expect(secrets.length).toBeLessThan(2 * new Set(secrets).size);
});
