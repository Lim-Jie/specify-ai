import type { TtsReply, TtsRequest } from "./model-messages.js";
import { ModelRunner } from "./model-runner.js";

/** Loaded by path, see `registerLocalModels`. */
export default class TtsRunner extends ModelRunner<TtsRequest, TtsReply> {
  constructor() {
    super("speech/tts-process");
  }
}
