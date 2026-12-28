// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BREAK_HOLD_MS,
  createConnectionMonitor,
  DOUBT_HOLD_MS,
} from "./connection-status.js";
import type { ConnectionReading, RoomConnection } from "./connection-status.js";

const FINE: RoomConnection = {
  state: "connected",
  own: "excellent",
  assistant: "excellent",
};
const FALTERING: RoomConnection = { ...FINE, state: "signalReconnecting" };
const CUT: RoomConnection = { ...FINE, state: "reconnecting" };

describe("createConnectionMonitor", () => {
  let shown: ConnectionReading[];
  let monitor: ReturnType<typeof createConnectionMonitor>;
  let isOnline: boolean;
  const last = () => {
    const { level, text } = shown.at(-1)!;
    return `${level}: ${text}`;
  };
  function goOnline(next: boolean) {
    isOnline = next;
    window.dispatchEvent(new Event(next ? "online" : "offline"));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    isOnline = true;
    vi.spyOn(navigator, "onLine", "get").mockImplementation(() => isOnline);
    shown = [];
    monitor = createConnectionMonitor((reading) => shown.push(reading));
  });
  afterEach(() => {
    monitor.destroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("claims nothing before there is a room", () => {
    expect(last()).toBe("none: Not connected.");
    monitor.setAnswered(true);
    monitor.setRoom(CUT);
    vi.advanceTimersByTime(60_000);
    expect(shown).toHaveLength(1);
  });

  it("knows at once that it is offline before there is a room", () => {
    goOnline(false);
    expect(last()).toBe("lost: You are offline.");
  });

  it("is good as soon as the room is joined", () => {
    monitor.setRoom({ ...FINE, own: "unknown", assistant: "unknown" });
    expect(last()).toBe("good: Your connection is good.");
  });

  describe("in a conversation", () => {
    beforeEach(() => monitor.setRoom(FINE));

    it.each([
      ["good", "fair: Your connection is fair."],
      ["poor", "weak: Your connection is weak."],
    ] as const)("tells a %s measurement of the User's side", (own, reading) => {
      monitor.setRoom({ ...FINE, own });
      vi.advanceTimersByTime(DOUBT_HOLD_MS);
      expect(last()).toBe(reading);
    });

    it("tells that the User is offline before the room notices", () => {
      goOnline(false);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: You are offline.");
      expect(shown.at(-1)?.isStopped).toBe(true);
    });

    it("blames nobody for a room that was lost while all was well", () => {
      monitor.setRoom(CUT);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: The connection was lost. Reconnecting.");
      monitor.setRetrying(false);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: The connection was lost.");
    });

    it("shows a lost signal that lasts, or at once when the sound is lost too", () => {
      monitor.setRoom(FALTERING);
      vi.advanceTimersByTime(DOUBT_HOLD_MS);
      expect(last()).toBe("lost: The connection was lost. Reconnecting.");
      monitor.setRoom(FINE);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.setRoom(FALTERING);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("good: Your connection is good.");
      monitor.setRoom(CUT);
      expect(last()).toBe("lost: The connection was lost. Reconnecting.");
    });

    it("names the User's side when it was weak before the room was lost", () => {
      monitor.setRoom({ ...FINE, own: "poor" });
      monitor.setRoom(CUT);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: Your connection was lost. Reconnecting.");
    });

    it("tells that nothing of the User gets through", () => {
      monitor.setRoom({ ...FINE, own: "lost" });
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: Your connection was lost. Reconnecting.");
    });

    it("keeps the bars of the User when the assistant is gone", () => {
      monitor.setAssistantGone(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe(
        "good: The assistant is not responding. Your connection is fine.",
      );
      monitor.setRoom({ ...FINE, own: "poor" });
      vi.advanceTimersByTime(DOUBT_HOLD_MS);
      expect(last()).toBe(
        "weak: The assistant is not responding. Your connection is weak.",
      );
    });

    it("stays with the assistant's absence while the room is joined again", () => {
      monitor.setAssistantGone(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      const before = shown.length;
      monitor.setAnswered(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.setRoom({ ...FINE, own: "unknown", assistant: "unknown" });
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(shown).toHaveLength(before);
      monitor.setAssistantGone(false);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("good: Your connection is good.");
    });

    it("still knows of the assistant's absence after a lost signal", () => {
      monitor.setAssistantGone(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.setRoom(FALTERING);
      vi.advanceTimersByTime(BREAK_HOLD_MS / 2);
      monitor.setRoom(FINE);
      vi.advanceTimersByTime(60_000);
      expect(last()).toBe(
        "good: The assistant is not responding. Your connection is fine.",
      );
    });

    it("tells a weak side of the assistant from the User's own", () => {
      monitor.setRoom({ ...FINE, assistant: "poor" });
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe(
        "good: The assistant's connection is weak. Yours is fine.",
      );
    });

    it("does not call the assistant gone when the room itself was lost", () => {
      monitor.setAssistantGone(true);
      monitor.setRoom(CUT);
      monitor.setAssistantGone(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: The connection was lost. Reconnecting.");
      monitor.setRoom(FINE);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("good: Your connection is good.");
    });

    it("clears the User's side once our server answers but the room does not", () => {
      monitor.setRoom(CUT);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.setAnswered(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe(
        "good: The assistant is not responding. Your connection is fine.",
      );
    });

    it("does not call the connection fine once our server is out of reach", () => {
      monitor.setAssistantGone(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.setAnswered(false);
      monitor.setRetrying(false);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("lost: The connection was lost.");
    });

    it.each([
      ["a weak measurement", DOUBT_HOLD_MS, { ...FINE, own: "poor" }],
      ["a lost room", BREAK_HOLD_MS, CUT],
      ["a lost signal", DOUBT_HOLD_MS, FALTERING],
    ] as const)("shows nothing of %s that passes", (_, holdMs, dip) => {
      const before = shown.length;
      for (let i = 0; i < 5; i += 1) {
        monitor.setRoom(dip);
        vi.advanceTimersByTime(holdMs - 1);
        monitor.setRoom(FINE);
        vi.advanceTimersByTime(1);
      }
      vi.advanceTimersByTime(60_000);
      expect(shown).toHaveLength(before);
    });

    it("shows trouble that keeps changing its form", () => {
      for (const own of ["poor", "good", "poor", "good"] as const) {
        monitor.setRoom({ ...FINE, own });
        vi.advanceTimersByTime(DOUBT_HOLD_MS / 3);
      }
      expect(shown.at(-1)?.level).not.toBe("good");
    });

    it("comes back by itself, also to a side that is still weak", () => {
      goOnline(false);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.setRoom({ ...FINE, own: "poor" });
      goOnline(true);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("weak: Your connection is weak.");
      monitor.setRoom(FINE);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      expect(last()).toBe("good: Your connection is good.");
    });

    it("forgets at once a conversation that was left", () => {
      monitor.setRoom(CUT);
      vi.advanceTimersByTime(BREAK_HOLD_MS);
      monitor.reset();
      expect(last()).toBe("none: Not connected.");
    });

    it("tells nothing more once destroyed", () => {
      const before = shown.length;
      monitor.setRoom(CUT);
      monitor.destroy();
      goOnline(false);
      vi.advanceTimersByTime(60_000);
      expect(shown).toHaveLength(before);
    });
  });
});
