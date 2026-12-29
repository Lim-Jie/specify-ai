import path from "node:path";
import { z } from "zod";

const STT_PROVIDERS = ["local", "soniox", "deepgram", "openai"] as const;
const TTS_PROVIDERS = ["local", "cartesia", "openai", "deepgram"] as const;

const PROVIDER_KEYS = {
  soniox: "SONIOX_API_KEY",
  deepgram: "DEEPGRAM_API_KEY",
  openai: "OPENAI_API_KEY",
  cartesia: "CARTESIA_API_KEY",
} as const;

/** In the United States. A key works only in the region of its project. */
const SONIOX_URL = "wss://stt-rt.soniox.com/transcribe-websocket";

// A hosting panel stores a variable left empty as "", which means "not set".
const unset = (value: unknown) => (value === "" ? undefined : value);
const optional = z.preprocess(unset, z.string().optional());
const list = (fallback: string) =>
  z.preprocess(unset, z.string().default(fallback)).transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item !== ""),
  );

const EnvSchema = z
  .object({
    LIVEKIT_URL: z.url({ protocol: /^wss?$/ }),
    LIVEKIT_API_KEY: z.string().min(1),
    LIVEKIT_API_SECRET: z.string().min(1),
    WEB_INTERNAL_URL: z.url({ protocol: /^https?$/ }),
    VOICE_SERVICE_SECRET: z.string().min(1),
    VOICE_DATA_DIR: z.preprocess(unset, z.string().default("./.data")),
    VOICE_AGENT_PORT: z.preprocess(
      unset,
      z.coerce.number().int().min(1).max(65535).default(3102),
    ),
    STT_PROVIDER: z.preprocess(unset, z.enum(STT_PROVIDERS).optional()),
    TTS_PROVIDER: z.preprocess(unset, z.enum(TTS_PROVIDERS).default("local")),
    STT_MODEL: optional,
    TTS_VOICE: optional,
    SONIOX_API_KEY: optional,
    // The plugin's own default is an older model.
    SONIOX_STT_MODEL: z.preprocess(unset, z.string().default("stt-rt-v6")),
    SONIOX_LANGUAGE_HINTS: list("en"),
    SONIOX_BASE_URL: z.preprocess(
      unset,
      z.url({ protocol: /^wss$/ }).default(SONIOX_URL),
    ),
    DEEPGRAM_API_KEY: optional,
    OPENAI_API_KEY: optional,
    CARTESIA_API_KEY: optional,
    // For every Organization without a key of its own.
    ANTHROPIC_API_KEY: optional,
    NODE_ENV: optional,
  })
  .transform((env) => ({
    ...env,
    // The keys of the others may be there for the voice alone.
    STT_PROVIDER: env.STT_PROVIDER ?? (env.SONIOX_API_KEY ? "soniox" : null),
  }))
  .superRefine((env, ctx) => {
    for (const variable of ["STT_PROVIDER", "TTS_PROVIDER"] as const) {
      const provider = env[variable];
      if (provider === null || provider === "local") continue;
      const key = PROVIDER_KEYS[provider];
      if (env[key]) continue;
      ctx.addIssue({
        code: "custom",
        path: [key],
        message: `needed because ${variable} is "${provider}"`,
      });
    }
  });

export type SttProvider = (typeof STT_PROVIDERS)[number];
export type TtsProvider = (typeof TTS_PROVIDERS)[number];

export type Config = {
  livekit: { url: string; apiKey: string; apiSecret: string };
  web: { url: string; secret: string };
  /** Absolute: Claude files a session under the folder it ran in. */
  dataDir: string;
  port: number;
  /**
   * What listens for an Organization without a key of its own. Null when nobody
   * does: speech on this machine has to be asked for.
   */
  stt: { provider: SttProvider | null; model: string | undefined };
  soniox: {
    model: string;
    languageHints: string[];
    /** Whether Soniox is told, as text, what the assistant says. */
    enableAgentTextInput: boolean;
    /** Where the voice goes: the host of the region of the Soniox project. */
    baseUrl: string;
  };
  tts: { provider: TtsProvider; voice: string | undefined };
  /** The key of this server, used for Organizations without one of their own. */
  anthropicApiKey: string | undefined;
  /**
   * Whether Claude may run on the Claude Code sign-in of this machine. Only
   * outside production: a subscription is for its owner's own use, and a
   * server answers other people.
   */
  canUseLocalLogin: boolean;
};

export class ConfigError extends Error {
  override name = "ConfigError";
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (issue) => `  ${issue.path.join(".")}: ${issue.message}`,
    );
    throw new ConfigError(
      `The voice agent cannot start. Fix these variables:\n${lines.join("\n")}`,
    );
  }
  const values = parsed.data;
  return {
    livekit: {
      url: values.LIVEKIT_URL,
      apiKey: values.LIVEKIT_API_KEY,
      apiSecret: values.LIVEKIT_API_SECRET,
    },
    web: {
      url: values.WEB_INTERNAL_URL.replace(/\/+$/, ""),
      secret: values.VOICE_SERVICE_SECRET,
    },
    dataDir: path.resolve(values.VOICE_DATA_DIR),
    port: values.VOICE_AGENT_PORT,
    stt: { provider: values.STT_PROVIDER, model: values.STT_MODEL },
    soniox: {
      model: values.SONIOX_STT_MODEL,
      languageHints: values.SONIOX_LANGUAGE_HINTS,
      // Older models refuse the whole stream when this is on.
      enableAgentTextInput: values.SONIOX_STT_MODEL.startsWith("stt-rt-v6"),
      baseUrl: values.SONIOX_BASE_URL,
    },
    tts: { provider: values.TTS_PROVIDER, voice: values.TTS_VOICE },
    anthropicApiKey: values.ANTHROPIC_API_KEY,
    canUseLocalLogin: values.NODE_ENV !== "production",
  };
}

export function modelsDirOf(config: Config) {
  return path.join(config.dataDir, "models");
}
