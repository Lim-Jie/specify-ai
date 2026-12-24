import type { JobContext, stt } from "@livekit/agents";
import { tokenize, tts } from "@livekit/agents";
import * as cartesia from "@livekit/agents-plugin-cartesia";
import * as deepgram from "@livekit/agents-plugin-deepgram";
import * as openai from "@livekit/agents-plugin-openai";
import * as soniox from "@livekit/agents-plugin-soniox";

import type { Config } from "../config.js";
import type { Listening } from "./metered-stt.js";
import type { SttReply, TtsReply } from "./model-messages.js";
import { DEFAULT_TTS_VOICE } from "./local-models.js";
import { LocalStt } from "./local-stt.js";
import { LocalTts } from "./local-tts.js";
import { MeteredStt } from "./metered-stt.js";
import { LOCAL_STT, LOCAL_TTS } from "./model-messages.js";

type Executor = JobContext["inferenceExecutor"];

/**
 * The longest Soniox allows. It hears from the words and the tone whether a
 * sentence is over, and a finished one ends as soon as with a short limit. This
 * is for someone who stops halfway: at 500 ms, each such pause ended a sentence.
 */
const LONGEST_PAUSE_MS = 3_000;

/** What people say about a website, and a recogniser gets wrong without help. */
const WEBSITE_TERMS = [
  "navbar",
  "header",
  "footer",
  "hero",
  "button",
  "icon",
  "dropdown",
  "sidebar",
  "checkout",
  "frontend",
  "backend",
];

type SttInput = {
  config: Config;
  models: Executor;
  projectName: string;
  listening: Listening;
};

/**
 * The plugins read their own key variable, which the config made sure is set.
 * A provider's recogniser is metered: when it fails, the conversation goes on
 * typed, where LiveKit would end it.
 */
export function createStt(input: SttInput): stt.STT {
  const { models, projectName, listening } = input;
  const { stt: config, soniox: sonioxConfig } = input.config;
  const model = config.model === undefined ? {} : { model: config.model };
  switch (config.provider) {
    case "local":
      return new LocalStt(
        async (request) =>
          (await models.doInference(LOCAL_STT, request)) as SttReply,
      );
    case "soniox":
      return new MeteredStt(
        new soniox.STT({
          ...sonioxConfig,
          context: {
            general: [
              { key: "domain", value: "Website review" },
              { key: "project", value: projectName },
            ],
            terms: [...WEBSITE_TERMS, projectName],
          },
          maxEndpointDelayMs: LONGEST_PAUSE_MS,
        }),
        listening,
      );
    case "deepgram":
      return new MeteredStt(new deepgram.STT(model), listening);
    case "openai":
      return new MeteredStt(new openai.STT(model), listening);
  }
}

export function createTts({ tts: config }: Config, models: Executor): tts.TTS {
  const { provider, voice } = config;
  switch (provider) {
    case "local":
      return bySentence(
        new LocalTts(
          async (request) =>
            (await models.doInference(LOCAL_TTS, request)) as TtsReply,
          voice ?? DEFAULT_TTS_VOICE,
        ),
      );
    case "cartesia":
      return new cartesia.TTS(voice === undefined ? {} : { voice });
    case "openai":
      return bySentence(
        new openai.TTS(
          voice === undefined ? {} : { voice: voice as openai.TTSVoices },
        ),
      );
    case "deepgram":
      // Deepgram names a voice by its model, such as "aura-2-thalia-en".
      return new deepgram.TTS(voice === undefined ? {} : { model: voice });
  }
}

/** Short sentences too are spoken at once: the first one ends the silence. */
function bySentence(voice: tts.TTS) {
  return new tts.StreamAdapter(
    voice,
    new tokenize.blingfire.SentenceTokenizer({
      retainFormat: true,
      minSentenceLength: 5,
    }),
  );
}
