import type * as Kokoro from "kokoro-js";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";

export const DEFAULT_STT_MODEL = "onnx-community/moonshine-base-ONNX";
const TTS_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
export const DEFAULT_TTS_VOICE = "af_heart";

// Measured on an M4: four threads are twice as fast as the default, and more
// add nothing.
const TTS_THREADS = Math.min(4, availableParallelism());

/** Call from a process that loads no other model: see `ModelRunner`. */
export async function loadSpeechToText(modelsDir: string, model: string) {
  const { env, pipeline } = await import("@huggingface/transformers");
  env.cacheDir = modelsDir;
  const transcriber = await pipeline("automatic-speech-recognition", model, {
    dtype: { encoder_model: "fp32", decoder_model_merged: "q4" },
    device: "cpu",
  });
  return async (samples: Float32Array) => {
    const { text } = await transcriber(samples);
    return text.trim();
  };
}

type KokoroParts = ConstructorParameters<typeof Kokoro.KokoroTTS>;

/** What is used here of kokoro-js's own, older transformers. */
type KokoroTransformers = {
  env: { cacheDir: string };
  StyleTextToSpeech2Model: {
    from_pretrained: (id: string, options: object) => Promise<KokoroParts[0]>;
  };
  AutoTokenizer: {
    from_pretrained: (id: string) => Promise<KokoroParts[1]>;
  };
};

/** Call from a process that loads no other model: see `ModelRunner`. */
export async function loadTextToSpeech(modelsDir: string) {
  const require = createRequire(import.meta.url);
  const { KokoroTTS } = require("kokoro-js") as typeof Kokoro;
  // `KokoroTTS.from_pretrained` has no thread setting, so it is put together
  // here with the transformers version that kokoro-js itself uses.
  const transformers = createRequire(require.resolve("kokoro-js"))(
    "@huggingface/transformers",
  ) as KokoroTransformers;
  transformers.env.cacheDir = modelsDir;
  const [model, tokenizer] = await Promise.all([
    transformers.StyleTextToSpeech2Model.from_pretrained(TTS_MODEL, {
      dtype: "fp32",
      device: "cpu",
      session_options: { intraOpNumThreads: TTS_THREADS },
    }),
    transformers.AutoTokenizer.from_pretrained(TTS_MODEL),
  ]);
  return new KokoroTTS(model, tokenizer);
}
