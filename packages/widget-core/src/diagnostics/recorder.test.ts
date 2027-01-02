import { afterEach, describe, expect, it, vi } from "vitest";

import { DIAGNOSTICS_MAX_MESSAGE_BYTES } from "../constants.js";
import { stubPage } from "../test-page.js";
import { createDiagnosticsRecorder } from "./recorder.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// The global object, which Node's is not, with events to listen for.
function stubWindow(href = "https://shop.example/cart") {
  const events = new EventTarget();
  stubPage(href, {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  });
  vi.stubGlobal(
    "window",
    Object.assign(Object.create(globalThis) as object, window),
  );
  return events;
}

function uncaught(type: string, fields: Record<string, unknown>) {
  return Object.assign(new Event(type), fields);
}

describe("createDiagnosticsRecorder", () => {
  it("empties the Trail on reset and keeps recording after it", () => {
    stubWindow();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const recorder = createDiagnosticsRecorder({
      apiOrigin: "https://api.example",
    });
    recorder.start();

    console.info("before the return");
    recorder.reset();
    expect(recorder.snapshot()).toEqual({ console: [], network: [] });

    console.info("after the return");
    recorder.stop();
    expect(recorder.snapshot().console.map(({ message }) => message)).toEqual([
      "after the return",
    ]);
  });

  it("hands each entry recorded after subscribe to the listener, until unsubscribed", () => {
    stubWindow();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const recorder = createDiagnosticsRecorder({
      apiOrigin: "https://api.example",
    });
    recorder.start();
    console.warn("before the subscription");

    const received: unknown[] = [];
    const unsubscribe = recorder.subscribe((entry) => received.push(entry));
    console.warn("while subscribed");
    unsubscribe();
    console.warn("after it");
    recorder.stop();

    expect(received).toEqual([
      {
        stream: "console",
        entry: expect.objectContaining({
          level: "warn",
          message: "while subscribed",
        }),
      },
    ]);
  });

  it("keeps no half of an emoji where a long message is cut", () => {
    stubWindow();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const recorder = createDiagnosticsRecorder({
      apiOrigin: "https://api.example",
    });
    recorder.start();
    const fits = "a".repeat(DIAGNOSTICS_MAX_MESSAGE_BYTES - 1);

    console.info(`${fits}\u{1F600}`);
    recorder.stop();
    expect(recorder.snapshot().console[0]?.message).toBe(
      `${fits}… [truncated]`,
    );
  });

  it("hides the secret of the page address in a message that repeats it", () => {
    stubWindow("https://app.example/reset?token=abc");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const recorder = createDiagnosticsRecorder({
      apiOrigin: "https://api.example",
    });
    recorder.start();
    console.warn('No route matched "/reset?token=abc"');
    recorder.stop();

    expect(recorder.snapshot().console).toEqual([
      expect.objectContaining({
        message: 'No route matched "/reset?token=%5Bredacted%5D"',
      }),
    ]);
  });

  it("records the errors and rejected promises nobody caught, until stopped", () => {
    const events = stubWindow();
    const recorder = createDiagnosticsRecorder({
      apiOrigin: "https://api.example",
    });
    recorder.start();

    events.dispatchEvent(
      uncaught("error", {
        error: new TypeError("items is undefined"),
        message: "Uncaught TypeError: items is undefined",
      }),
    );
    // A script of another origin hides its error.
    events.dispatchEvent(
      uncaught("error", { error: null, message: "Script error." }),
    );
    // Harmless, and sent with every frame by some pages.
    events.dispatchEvent(
      uncaught("error", {
        error: null,
        message:
          "ResizeObserver loop completed with undelivered notifications.",
      }),
    );
    events.dispatchEvent(
      uncaught("unhandledrejection", { reason: new Error("Request failed") }),
    );
    recorder.stop();
    events.dispatchEvent(
      uncaught("error", { error: new Error("after the stop") }),
    );

    expect(recorder.snapshot().console).toEqual([
      expect.objectContaining({
        level: "error",
        message: "Uncaught TypeError: items is undefined",
      }),
      expect.objectContaining({
        level: "error",
        message: "Script error.",
      }),
      expect.objectContaining({
        level: "error",
        message: "Uncaught (in promise) Error: Request failed",
      }),
    ]);
  });
});
