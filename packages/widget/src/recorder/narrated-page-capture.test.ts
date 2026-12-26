import { afterEach, expect, it, vi } from "vitest";

import { captureNarratedPage } from "./narrated-page-capture.js";
import type { NarratedSecrets, NarratedStore } from "./narrated-store.js";
import { hideInAttribute, watchPage } from "./page-secrets.js";
import { stubPage } from "../test-page.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps each secret once, and that of a link again once the page opens it", async () => {
  vi.useFakeTimers();
  stubPage();
  Object.assign(window, {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  const stopWatching = watchPage();
  const written: NarratedSecrets[] = [];
  const appendEvents = vi.fn<NarratedStore["appendEvents"]>(
    async (_, known) => {
      if (known) written.push(known);
      return true;
    },
  );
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
  const link = "/invite?token=4f1a9c0be27d";
  const textsOf = (list: keyof NarratedSecrets) =>
    written.flatMap((known) => known[list].map(([text]) => text));

  hideInAttribute(link, true);
  await vi.advanceTimersByTimeAsync(2_000);
  expect(textsOf("linkSecrets")).toEqual(["4f1a9c0be27d"]);
  expect(textsOf("secrets")).toEqual([]);

  window.location.href = `https://shop.example${link}`;
  window.history.pushState(null, "", link);
  await vi.advanceTimersByTimeAsync(2_000);
  expect(textsOf("linkSecrets")).toEqual(["4f1a9c0be27d"]);
  expect(textsOf("secrets").filter((text) => !text.includes("?"))).toEqual([
    "4f1a9c0be27d",
  ]);
  stopWatching();
});
