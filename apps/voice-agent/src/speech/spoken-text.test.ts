import { initializeLogger, voice } from "@livekit/agents";
import { AudioFrame } from "@livekit/rtc-node";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { followSpokenText, markSpokenText } from "./spoken-text.js";

beforeAll(() => {
  initializeLogger({ pretty: false, level: "silent" });
});

class FakeOutput extends voice.AudioOutput {
  readonly played: AudioFrame[] = [];

  override async captureFrame(frame: AudioFrame) {
    await super.captureFrame(frame);
    this.played.push(frame);
  }

  clearBuffer() {
    this.onPlaybackFinished({ playbackPosition: 0, interrupted: true });
  }
}

const sound = (count: number) =>
  Array.from({ length: count }, () => AudioFrame.create(24_000, 1, 2_400));

describe("followSpokenText", () => {
  it("passes the words on with their sound, every letter once", async () => {
    const output = new FakeOutput();
    const onText = vi.fn();
    followSpokenText(output, onText);
    const frames = sound(7);
    markSpokenText(frames, "Should I save it? ");
    for (const frame of frames) await output.captureFrame(frame);

    expect(output.played).toEqual(frames);
    const texts = onText.mock.calls.map(([text]) => text as string);
    expect(texts.join("")).toBe("Should I save it? ");
    expect(texts.length).toBeGreaterThan(1);
  });

  it("ends the turn when the User talks over it", async () => {
    const output = new FakeOutput();
    const onText = vi.fn();
    followSpokenText(output, onText);
    const [first, ...rest] = sound(3);
    markSpokenText([first!, ...rest], "Should I save it? ");
    await output.captureFrame(first!);
    output.clearBuffer();
    expect(onText.mock.calls).toEqual([
      ["Should"],
      ["", { endOfSegment: true }],
    ]);
  });

  it("stays silent about sound without words", async () => {
    const output = new FakeOutput();
    const onText = vi.fn();
    followSpokenText(output, onText);
    for (const frame of sound(2)) await output.captureFrame(frame);
    expect(onText).not.toHaveBeenCalled();
  });
});
