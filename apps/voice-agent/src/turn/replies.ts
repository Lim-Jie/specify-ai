import type { llm } from "@livekit/agents";
import { voice } from "@livekit/agents";

import { REST_MS } from "./whole-turns.js";

export const INTERRUPTION = {
  mode: "vad",
  // One word over a reply, such as an "okay" while the Developer works, goes
  // unheard: it would stop both Claudes.
  minWords: 2,
  // The reply waits for the last words. Resumed before they are there, it would
  // go on for a moment and then break off again.
  falseInterruptionTimeout: REST_MS,
} as const;

/** What Claude wrote, and how much of it was heard before it was cut off. */
export type CutOff = { written: string; heard: string };

type Reply = {
  speech: voice.SpeechHandle;
  written: string;
  over: Promise<undefined>;
};

/**
 * A reply is spoken to its end, whatever happens on the page meanwhile. Only
 * the User cuts it off: by speaking, by typing or with the Stop button.
 */
export class Replies {
  readonly #session: Pick<voice.AgentSession, "interrupt">;
  /** Not over yet, or cut off without Claude knowing. */
  #replies: Reply[] = [];
  #next: (() => void) | null = null;
  /** When a single word was last said over this reply. */
  #singleWordAt = 0;

  /** `onAnswered` is called after each reply that was heard to its end. */
  constructor(
    session: Pick<voice.AgentSession, "interrupt" | "on">,
    onAnswered: () => void,
  ) {
    this.#session = session;
    const { SpeechCreated, UserInputTranscribed } =
      voice.AgentSessionEventTypes;
    session.on(UserInputTranscribed, ({ transcript, isFinal }) => {
      const words = countWords(transcript);
      if (words > 0) this.#heardWords(words, isFinal);
    });
    session.on(SpeechCreated, ({ source, speechHandle: speech }) => {
      if (source !== "generate_reply") return;
      this.#singleWordAt = 0;
      const over = Promise.withResolvers<undefined>();
      const reply: Reply = { speech, written: "", over: over.promise };
      this.#replies.push(reply);
      speech.addDoneCallback(() => {
        this.#onOver(reply);
        over.resolve(undefined);
        if (!speech.interrupted) onAnswered();
      });
    });
  }

  /** Keeps what the newest reply says, to know later what was not heard. */
  takeDown(say: (text: string) => void) {
    const reply = this.#replies.at(-1);
    return (text: string) => {
      if (reply) reply.written += text;
      say(text);
    };
  }

  /**
   * Silent at once, and settled a moment later. Not forced: LiveKit would then
   * end the reply before it knows what was heard, and log all of it as said.
   */
  async stop() {
    this.#allowInterruptions(true);
    this.#session.interrupt();
    await this.settled();
  }

  /** Waits until it is known how much was heard of what was cut off. */
  async settled() {
    await Promise.all(
      this.#replies.flatMap(({ speech, over }) =>
        speech.interrupted ? [over] : [],
      ),
    );
  }

  /** What was cut off since the last call. */
  takeCutOffs(): CutOff[] {
    const isTaken = ({ speech }: Reply) => speech.interrupted && speech.done();
    const taken = this.#replies.filter(isTaken);
    this.#replies = this.#replies.filter((reply) => !isTaken(reply));
    return taken.map(({ speech, written }) => ({
      written,
      heard: textOf(speech.chatItems),
    }));
  }

  /** Acts once no reply is under way. Not at all if the User cuts it off. */
  whenOver(act: () => void) {
    if (this.#isUnderWay) this.#next = act;
    else act();
  }

  /**
   * LiveKit counts the User's words itself, with two gaps: one is enough to end
   * a reply that is still being made, and one it left unanswered is added to
   * one said minutes later.
   */
  #heardWords(words: number, isFinal: boolean) {
    const now = Date.now();
    const isSingleWord =
      isFinal &&
      words < INTERRUPTION.minWords &&
      this.#isUnderWay &&
      now - this.#singleWordAt > REST_MS;
    this.#allowInterruptions(!isSingleWord);
    if (!isSingleWord) return;
    const isFirst = this.#singleWordAt === 0;
    this.#singleWordAt = now;
    // Said over a reply that may not be interrupted, a turn is forgotten. That
    // is right for a second word, with the one before it. The first one stays,
    // for a word that may follow it.
    if (isFirst) {
      setImmediate(() => {
        this.#allowInterruptions(true);
      });
    }
  }

  #allowInterruptions(isAllowed: boolean) {
    for (const { speech } of this.#replies) {
      if (!speech.interrupted) speech.allowInterruptions = isAllowed;
    }
  }

  get #isUnderWay() {
    return this.#replies.some(({ speech }) => !speech.interrupted);
  }

  #onOver(reply: Reply) {
    if (reply.speech.interrupted) {
      this.#next = null;
      return;
    }
    this.#replies = this.#replies.filter((other) => other !== reply);
    if (this.#isUnderWay) return;
    const next = this.#next;
    this.#next = null;
    next?.();
  }
}

function countWords(text: string) {
  return text.split(/\s+/).filter((word) => word !== "").length;
}

function textOf(items: readonly llm.ChatItem[]) {
  return items
    .flatMap((item) =>
      item.type === "message" && item.role === "assistant"
        ? [item.textContent ?? ""]
        : [],
    )
    .join(" ")
    .trim();
}
