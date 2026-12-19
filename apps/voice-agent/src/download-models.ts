import { modelsDirOf, readConfig } from "./config.js";
import SttRunner from "./speech/stt-runner.js";
import TtsRunner from "./speech/tts-runner.js";

/**
 * Fetches the local speech models ahead of time. Without this, the first start
 * does, and LiveKit gives up on a start that takes over five minutes.
 */
const config = readConfig();
const runners = [
  ...(config.stt.provider === "local" ? [new SttRunner()] : []),
  ...(config.tts.provider === "local" ? [new TtsRunner()] : []),
];

for (const runner of runners) {
  await runner.initialize();
  await runner.close();
}
console.info(`The speech models are in ${modelsDirOf(config)}.`);
