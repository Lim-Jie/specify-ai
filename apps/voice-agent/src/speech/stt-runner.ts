import type { SttReply, SttRequest } from "./model-messages.js";
import { ModelRunner } from "./model-runner.js";

/** Loaded by path, see `registerLocalModels`. */
export default class SttRunner extends ModelRunner<SttRequest, SttReply> {
  constructor() {
    super("speech/stt-process");
  }
}
