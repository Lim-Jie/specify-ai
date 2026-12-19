import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { WholeTurns } from "./whole-turns.js";

const missing = vi.fn<(text: string) => void>();
let turns: WholeTurns;

beforeEach(() => {
  vi.useFakeTimers();
  missing.mockReset();
  turns = new WholeTurns(missing);
});

afterEach(() => {
  vi.useRealTimers();
});

test("passes a turn on when all of it was heard", () => {
  turns.heard({ transcript: "Make it", isFinal: false });
  turns.heard({ transcript: "Make it green.", isFinal: true });
  expect(turns.complete("Make it green.")).toBe("Make it green.");
});

test("holds a turn until its last words are there", () => {
  turns.heard({ transcript: "Change the color.", isFinal: true });
  turns.heard({ transcript: " Of the", isFinal: false });
  expect(turns.complete("Change the color.")).toBeNull();
  turns.heard({ transcript: " Of the header.", isFinal: true });
  expect(turns.complete("Of the header.")).toBe(
    "Change the color of the header.",
  );
  vi.runAllTimers();
  expect(missing).not.toHaveBeenCalled();
});

test("goes on without last words that never come", () => {
  turns.heard({ transcript: "Of the", isFinal: false });
  expect(turns.complete("Change the color.")).toBeNull();
  vi.advanceTimersByTime(3_000);
  turns.heard({ transcript: "Of the header", isFinal: false });
  vi.advanceTimersByTime(3_000);
  expect(missing).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(missing).toHaveBeenCalledExactlyOnceWith("Change the color.");
  expect(turns.complete("Hello?")).toBe("Hello?");
});

test("gives back what it holds when the conversation ends", () => {
  turns.heard({ transcript: "Of the", isFinal: false });
  turns.complete("Change the color.");
  expect(turns.stop()).toBe("Change the color.");
  vi.runAllTimers();
  expect(missing).not.toHaveBeenCalled();
});
