/** Names under which the models answer to the jobs. */
export const LOCAL_STT = "specify_local_stt";
export const LOCAL_TTS = "specify_local_tts";

/** Audio travels as base64 of 16-bit mono samples: LiveKit sends JSON. */
export type SttRequest = { pcm: string };
export type SttReply = { text: string };
export type TtsRequest = { text: string; voice: string };
export type TtsReply = { pcm: string };

/** What the two models expect and give. */
export const STT_SAMPLE_RATE = 16_000;
export const TTS_SAMPLE_RATE = 24_000;
