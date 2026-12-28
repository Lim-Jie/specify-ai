import { joinSpeech } from "@workspace/voice-protocol";

/**
 * Longer than the recogniser takes for its last words, see
 * `LONGEST_PAUSE_MS` in `speech-providers.ts`.
 */
export const REST_MS = 4_000;

type Heard = { transcript: string; isFinal: boolean };

/**
 * LiveKit hands a turn over 300 ms after the last word, when the recogniser may
 * still be busy with it. That word would become a turn of its own, so a turn
 * is held back until the rest of it is there.
 */
export class WholeTurns {
  readonly #onRestMissing: (text: string) => void;
  #held = "";
  #isMidSentence = false;
  #timer: NodeJS.Timeout | undefined;

  /** `onRestMissing` gets a held turn whose last words never came. */
  constructor(onRestMissing: (text: string) => void) {
    this.#onRestMissing = onRestMissing;
  }

  heard({ transcript, isFinal }: Heard) {
    this.#isMidSentence = !isFinal && transcript.trim() !== "";
    if (this.#held !== "") this.#waitForRest();
  }

  /** The turn with what was held before it, or null to hold it too. */
  complete(text: string) {
    clearTimeout(this.#timer);
    const turn = joinSpeech(this.#held, text);
    this.#held = this.#isMidSentence ? turn : "";
    if (!this.#isMidSentence) return turn;
    this.#waitForRest();
    return null;
  }

  /** Returns what is still held. */
  stop() {
    clearTimeout(this.#timer);
    const turn = this.#held;
    this.#held = "";
    return turn;
  }

  #waitForRest() {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#isMidSentence = false;
      this.#onRestMissing(this.stop());
    }, REST_MS);
  }
}
