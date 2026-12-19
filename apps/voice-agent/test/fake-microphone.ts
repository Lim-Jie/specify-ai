import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { AudioFrame, AudioSource } from "@livekit/rtc-node";

const SAMPLE_RATE = 48_000;
const FRAME = SAMPLE_RATE / 50;
const QUEUE_MS = 100;

/** Like a real one, it never stops: between words it sends silence. */
export class FakeMicrophone {
  readonly source = new AudioSource(SAMPLE_RATE, 1, QUEUE_MS);
  #words: Int16Array[] = [];
  #onSpoken: (() => void) | null = null;
  #open = true;

  constructor() {
    void this.#run();
  }

  /** Resolves with the time the last word was out. */
  say(text: string) {
    const samples = speak(text);
    for (let start = 0; start < samples.length; start += FRAME) {
      const frame = new Int16Array(FRAME);
      frame.set(samples.subarray(start, start + FRAME));
      this.#words.push(frame);
    }
    return new Promise<number>((resolve) => {
      this.#onSpoken = () => {
        resolve(Date.now() + QUEUE_MS);
      };
    });
  }

  async close() {
    this.#open = false;
    await this.source.close();
  }

  async #run() {
    while (this.#open) {
      const samples = this.#words.shift() ?? new Int16Array(FRAME);
      await this.source.captureFrame(
        new AudioFrame(samples, SAMPLE_RATE, 1, FRAME),
      );
      if (this.#words.length > 0) continue;
      this.#onSpoken?.();
      this.#onSpoken = null;
    }
  }
}

/** A real voice, from macOS, without the silence after the last word. */
function speak(text: string) {
  const dir = mkdtempSync(path.join(tmpdir(), "voice-smoke-"));
  try {
    const spoken = path.join(dir, "speech.aiff");
    const raw = path.join(dir, "speech.pcm");
    execFileSync("say", ["-o", spoken, text]);
    execFileSync("ffmpeg", [
      ...["-loglevel", "error", "-i", spoken, "-ac", "1"],
      ...["-ar", String(SAMPLE_RATE), "-f", "s16le", raw],
    ]);
    const bytes = new Uint8Array(readFileSync(raw));
    const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
    const end = samples.findLastIndex((sample) => Math.abs(sample) > 300);
    return samples.subarray(0, end + 1);
  } finally {
    rmSync(dir, { recursive: true });
  }
}
