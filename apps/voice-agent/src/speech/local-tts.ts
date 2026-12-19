import type { APIConnectOptions } from "@livekit/agents";
import type { AudioFrame } from "@livekit/rtc-node";
import { randomUUID } from "node:crypto";
import { AudioByteStream, tts } from "@livekit/agents";

import type { TtsReply, TtsRequest } from "./model-messages.js";
import { TTS_SAMPLE_RATE } from "./model-messages.js";
import { fromBase64 } from "./pcm.js";
import { splitSentence } from "./split-sentence.js";
import { markSpokenText } from "./spoken-text.js";

type Speak = (request: TtsRequest) => Promise<TtsReply>;

/** Speaks one sentence per call: `StreamAdapter` splits the text. */
export class LocalTts extends tts.TTS {
  label = "specify.LocalTts";
  readonly #speak: Speak;
  readonly #voice: string;
  #last: Promise<unknown> = Promise.resolve();

  constructor(speak: Speak, voice: string) {
    super(TTS_SAMPLE_RATE, 1, { streaming: false });
    this.#speak = speak;
    this.#voice = voice;
  }

  synthesize(
    text: string,
    connOptions?: APIConnectOptions,
    abortSignal?: AbortSignal,
  ) {
    return new LocalSpeech(
      {
        speak: (piece) => this.#speak({ text: piece, voice: this.#voice }),
        inTurn: (task) => this.#inTurn(task),
      },
      text,
      this,
      connOptions,
      abortSignal,
    );
  }

  stream(): tts.SynthesizeStream {
    throw new Error("LocalTts speaks whole sentences.");
  }

  /**
   * LiveKit asks for all sentences at once. Taken one by one, those the User
   * talked over are dropped instead of keeping the model busy.
   */
  #inTurn(task: () => Promise<void>) {
    const turn = this.#last.then(task);
    this.#last = turn.catch(() => undefined);
    return turn;
  }
}

type Model = {
  speak: (text: string) => Promise<TtsReply>;
  inTurn: (task: () => Promise<void>) => Promise<void>;
};

class LocalSpeech extends tts.ChunkedStream {
  label = "specify.LocalSpeech";
  readonly #model: Model;

  constructor(
    model: Model,
    ...rest: ConstructorParameters<typeof tts.ChunkedStream>
  ) {
    super(...rest);
    this.#model = model;
  }

  protected async run() {
    try {
      await this.#model.inTurn(() => this.#speak());
    } finally {
      this.queue.close();
    }
  }

  async #speak() {
    const requestId = randomUUID();
    const bytes = new AudioByteStream(TTS_SAMPLE_RATE, 1);
    const put = (frames: AudioFrame[], final: boolean) => {
      if (this.abortSignal.aborted) return;
      for (const frame of frames) {
        this.queue.put({ requestId, segmentId: requestId, frame, final });
      }
    };
    for (const text of splitSentence(this.inputText)) {
      if (this.abortSignal.aborted) return;
      const { pcm } = await this.#model.speak(text);
      const frames = bytes.write(fromBase64(pcm));
      markSpokenText(frames, `${text} `);
      put(frames, false);
    }
    put(bytes.flush(), true);
  }
}
