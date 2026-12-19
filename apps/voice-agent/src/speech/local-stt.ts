import { mergeFrames, normalizeLanguage, stt } from "@livekit/agents";

import type { SttReply, SttRequest } from "./model-messages.js";
import { toBase64 } from "./pcm.js";

type Transcribe = (request: SttRequest) => Promise<SttReply>;

/** Hears one stretch of speech at a time: LiveKit's VAD cuts them out. */
export class LocalStt extends stt.STT {
  label = "specify.LocalStt";
  readonly #transcribe: Transcribe;

  constructor(transcribe: Transcribe) {
    super({ streaming: false, interimResults: false });
    this.#transcribe = transcribe;
  }

  /** Audio comes at `STT_SAMPLE_RATE`, the rate the session is opened with. */
  protected async _recognize(
    buffer: Parameters<typeof mergeFrames>[0],
  ): Promise<stt.SpeechEvent> {
    const audio = mergeFrames(buffer);
    const { text } = await this.#transcribe({ pcm: toBase64(audio.data) });
    return {
      type: stt.SpeechEventType.FINAL_TRANSCRIPT,
      alternatives: [
        {
          language: normalizeLanguage("en"),
          text,
          startTime: 0,
          endTime: 0,
          confidence: 1,
        },
      ],
    };
  }

  stream(): stt.SpeechStream {
    throw new Error("LocalStt works on whole utterances.");
  }
}
