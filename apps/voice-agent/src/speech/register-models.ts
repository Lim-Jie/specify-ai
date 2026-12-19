import { InferenceRunner } from "@livekit/agents";

import { siblingModule } from "../sibling-module.js";
import { LOCAL_STT, LOCAL_TTS } from "./model-messages.js";

/** LiveKit loads these once, in a process that all conversations share. */
export function registerLocalModels(use: { stt: boolean; tts: boolean }) {
  if (use.stt) {
    InferenceRunner.registerRunner(
      LOCAL_STT,
      siblingModule("speech/stt-runner").href,
    );
  }
  if (use.tts) {
    InferenceRunner.registerRunner(
      LOCAL_TTS,
      siblingModule("speech/tts-runner").href,
    );
  }
}
