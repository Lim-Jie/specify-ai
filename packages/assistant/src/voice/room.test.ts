import type { RoomOptions } from "livekit-client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { joinRoom } from "./room.js";
import type { MicrophoneState } from "./room.js";

/** The one microphone of the browser, as LiveKit hands it over. */
class FakeMicrophone {
  isOpen = true;
  isMuted = false;
  isPaused = false;

  /** Whether a sound in the room would leave the browser. */
  get isHeard() {
    return this.isOpen && !this.isMuted && !this.isPaused;
  }

  mute() {
    this.isMuted = true;
    return Promise.resolve();
  }

  stop() {
    this.isOpen = false;
  }

  pauseUpstream() {
    this.isPaused = true;
    return Promise.resolve();
  }

  resumeUpstream() {
    this.isPaused = false;
    return Promise.resolve();
  }
}

const browser = vi.hoisted(() => ({
  /** Every microphone it has opened. */
  opened: [] as unknown[],
  ask: (): Promise<void> => Promise.resolve(),
}));

vi.mock("livekit-client", async (importOriginal) => {
  class Room {
    remoteParticipants = new Map();
    #published: FakeMicrophone | undefined;
    readonly #options?: RoomOptions;

    constructor(options?: RoomOptions) {
      this.#options = options;
    }

    localParticipant = {
      identity: "user",
      getTrackPublication: () => this.#published,
      createTracks: async () => {
        await browser.ask();
        return [this.#open()];
      },
      publishTrack: (microphone: FakeMicrophone) => {
        this.#published = microphone;
        return Promise.resolve();
      },
      setMicrophoneEnabled: (enabled: boolean) => {
        const microphone = this.#published;
        if (!microphone || microphone.isMuted === !enabled) {
          return Promise.resolve();
        }
        microphone.isMuted = !enabled;
        if (this.#options?.publishDefaults?.stopMicTrackOnMute) {
          microphone.stop();
          if (enabled) this.#published = this.#open();
        }
        return Promise.resolve();
      },
    };

    on() {
      return this;
    }
    registerTextStreamHandler() {}
    connect = () => Promise.resolve();
    disconnect = () => Promise.resolve();

    #open() {
      const microphone = new FakeMicrophone();
      browser.opened.push(microphone);
      return microphone;
    }
  }
  return { ...(await importOriginal<object>()), Room };
});

const microphones = () => browser.opened as FakeMicrophone[];

async function join() {
  const shown: MicrophoneState[] = [];
  const room = await joinRoom({
    serverUrl: "ws://livekit.test",
    token: "token",
    container: document.createElement("div").attachShadow({ mode: "open" }),
    calls: [],
    onState: vi.fn(),
    onDeveloper: vi.fn(),
    onAnswerTime: vi.fn(),
    onLine: vi.fn(),
    onMicrophone: (state) => shown.push(state),
    onAudioBlocked: vi.fn(),
    onTrack: vi.fn(),
    onAbsence: vi.fn(),
    onClose: vi.fn(),
    outbox: [],
  });
  return { room, shown };
}

beforeEach(() => {
  browser.opened = [];
  browser.ask = () => Promise.resolve();
});

describe("the microphone", () => {
  it("stays open while muted, and sends nothing", async () => {
    const { room, shown } = await join();
    await room.setMuted(false);

    await room.setMuted(true);

    const [microphone] = microphones();
    expect(microphone).toMatchObject({ isOpen: true, isPaused: true });
    expect(microphone?.isHeard).toBe(false);
    expect(shown.at(-1)).toBe("muted");

    await room.setMuted(false);

    expect(microphones()).toHaveLength(1);
    expect(microphone?.isHeard).toBe(true);
    expect(shown.at(-1)).toBe("on");
  });

  it("is not asked for while muted from the start", async () => {
    const { room, shown } = await join();

    await room.setMuted(true);

    expect(microphones()).toHaveLength(0);
    expect(shown.at(-1)).toBe("muted");
  });

  it.each([true, false])(
    "ends as the last of quick presses asks: muted %s",
    async (last) => {
      const { room, shown } = await join();
      await room.setMuted(false);

      await Promise.all([!last, last, !last, last].map(room.setMuted));

      expect(microphones()).toHaveLength(1);
      expect(microphones()[0]?.isHeard).toBe(!last);
      expect(shown.at(-1)).toBe(last ? "muted" : "on");
    },
  );

  it("is never heard when muted while the browser asks", async () => {
    let allow = () => {};
    const ask = vi.fn(() => new Promise<void>((resolve) => (allow = resolve)));
    browser.ask = ask;
    const { room, shown } = await join();
    const unmuted = room.setMuted(false);
    await vi.waitFor(() => expect(ask).toHaveBeenCalled());

    const muted = room.setMuted(true);
    expect(shown).toEqual(["muted"]);
    allow();
    await Promise.all([unmuted, muted]);

    expect(microphones()).toHaveLength(1);
    expect(microphones()[0]?.isHeard).toBe(false);
    expect(shown.at(-1)).toBe("muted");
  });

  it("is asked for again after a refusal", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    browser.ask = () => Promise.reject(new Error("Permission denied"));
    const { room, shown } = await join();
    await room.setMuted(false);
    expect(shown.at(-1)).toBe("refused");

    browser.ask = () => Promise.resolve();
    await room.setMuted(false);

    expect(microphones()[0]?.isHeard).toBe(true);
    expect(shown.at(-1)).toBe("on");
  });
});
