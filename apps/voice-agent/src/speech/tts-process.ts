import type { KokoroTTS } from "kokoro-js";

import type { TtsReply, TtsRequest } from "./model-messages.js";
import { modelsDirOf, readConfig } from "../config.js";
import { DEFAULT_TTS_VOICE, loadTextToSpeech } from "./local-models.js";
import { TTS_SAMPLE_RATE } from "./model-messages.js";
import { serveModel } from "./model-process.js";
import { toBase64, toInt16, trimSilence } from "./pcm.js";

type Voice = keyof KokoroTTS["voices"];

const config = readConfig();
const tts = await loadTextToSpeech(modelsDirOf(config));

// Also fails here, at the start, when TTS_VOICE names no voice of Kokoro.
await speak("Hello.", config.tts.voice ?? DEFAULT_TTS_VOICE);

serveModel(async ({ text, voice }: TtsRequest): Promise<TtsReply> => {
  const samples = await speak(text, voice);
  return { pcm: toBase64(toInt16(trimSilence(samples, TTS_SAMPLE_RATE))) };
});

async function speak(text: string, voice: string) {
  const { audio } = await tts.generate(text, { voice: voice as Voice });
  return audio;
}
