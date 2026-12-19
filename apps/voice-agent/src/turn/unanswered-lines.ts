import { joinSpeech } from "@workspace/voice-protocol";

type Line = { text: string; at: number; isSpoken: boolean };

/**
 * What the User said and the assistant has not reacted to. Someone who goes on
 * speaking before it has said or done anything is still on the same message.
 */
export class UnansweredLines {
  #lines: Line[] = [];

  add(line: Line) {
    const last = this.#lines.at(-1);
    if (last?.isSpoken && line.isSpoken) {
      last.text = joinSpeech(last.text, line.text);
    } else {
      this.#lines.push({ ...line });
    }
  }

  /** The assistant reacted, so these are complete. */
  take() {
    const lines = this.#lines;
    this.#lines = [];
    return lines;
  }
}
