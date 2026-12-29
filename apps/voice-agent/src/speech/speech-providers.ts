import type { SpeechKey } from "@workspace/voice-protocol";
import type { JobContext, stt } from "@livekit/agents";
import { tokenize, tts } from "@livekit/agents";
import * as cartesia from "@livekit/agents-plugin-cartesia";
import * as deepgram from "@livekit/agents-plugin-deepgram";
import * as openai from "@livekit/agents-plugin-openai";
import * as soniox from "@livekit/agents-plugin-soniox";

import type { Config, SttProvider } from "../config.js";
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

/** Where Soniox listens. A key works only in the region of its project. */
const SONIOX_HOSTS: Record<NonNullable<SpeechKey["region"]>, string> = {
  us: "stt-rt.soniox.com",
  eu: "stt-rt.eu.soniox.com",
  jp: "stt-rt.jp.soniox.com",
  in: "stt-rt.in.soniox.com",
};

/** Who turns the User's voice into text. */
export type Ears = {
  provider: SttProvider;
  /** The Organization's, and null for what this service was set up with. */
  key: SpeechKey | null;
};

/** The Organization's own key comes first. Null when nobody listens. */
export function chooseEars(
  key: SpeechKey | null | undefined,
  { stt: { provider } }: Pick<Config, "stt">,
): Ears | null {
  if (key) return { provider: key.provider, key };
  return provider && { provider, key: null };
}

type SttInput = {
  ears: Ears;
  config: Config;
  models: Executor;
  projectName: string;
  listening: Listening;
};

/**
 * Without the Organization's key, the plugins read their own key variable,
 * which the config made sure is set. A provider's recogniser is metered: when it fails, the conversation goes on
 * typed, where LiveKit would end it.
 */
export function createStt(input: SttInput): stt.STT {
  const { ears, models, projectName, listening } = input;
  const { stt: config, soniox: sonioxConfig } = input.config;
  const { provider, key } = ears;
  const options = {
    ...(key && { apiKey: key.apiKey }),
    // It names a model of the provider this service was set up with.
    ...(config.model !== undefined &&
      config.provider === provider && { model: config.model }),
  };
  switch (provider) {
    case "local":
      return new LocalStt(
        async (request) =>
          (await models.doInference(LOCAL_STT, request)) as SttReply,
      );
    case "soniox":
      return new MeteredStt(
        new soniox.STT({
          ...sonioxConfig,
          ...(key && {
            apiKey: key.apiKey,
            baseUrl: `wss://${SONIOX_HOSTS[key.region ?? "us"]}/transcribe-websocket`,
          }),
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
      return new MeteredStt(new deepgram.STT(options), listening);
    case "openai":
      return new MeteredStt(new openai.STT(options), listening);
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
