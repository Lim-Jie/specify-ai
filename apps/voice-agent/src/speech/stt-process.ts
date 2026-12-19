import type { SttReply, SttRequest } from "./model-messages.js";
import { modelsDirOf, readConfig } from "../config.js";
import { DEFAULT_STT_MODEL, loadSpeechToText } from "./local-models.js";
import { STT_SAMPLE_RATE } from "./model-messages.js";
import { serveModel } from "./model-process.js";
import { fromBase64, toFloat } from "./pcm.js";

const config = readConfig();
const transcribe = await loadSpeechToText(
  modelsDirOf(config),
  config.stt.model ?? DEFAULT_STT_MODEL,
);
// The first run is the slow one, so it happens before anyone speaks.
await transcribe(new Float32Array(STT_SAMPLE_RATE));

serveModel(
  async ({ pcm }: SttRequest): Promise<SttReply> => ({
    text: await transcribe(toFloat(fromBase64(pcm))),
  }),
);
