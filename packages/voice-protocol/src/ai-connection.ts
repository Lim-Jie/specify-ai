import { z } from "zod";

/**
 * What the assistant of an Organization thinks and listens with. The dashboard
 * keeps it, and hands it to the voice agent with each conversation.
 */

/** Whoever runs the model. `anthropic` is Claude, `google` is Gemini. */
export const AI_PROVIDERS = [
  "anthropic",
  "openai",
  "xai",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "openrouter",
  "together",
  "fireworks",
  "moonshot",
  "zai",
  /** Any other API that is compatible with OpenAI's, at an address of its own. */
  "custom",
] as const;
export const AiProviderSchema = z.enum(AI_PROVIDERS);
export type AiProvider = z.infer<typeof AiProviderSchema>;

/**
 * Whose plan can pay for the assistant: Claude, ChatGPT and Grok. Only on a
 * local instance, since a plan is for its owner's own use.
 */
export const SUBSCRIPTION_PROVIDERS = ["anthropic", "openai", "xai"] as const;
export const SubscriptionProviderSchema = z.enum(SUBSCRIPTION_PROVIDERS);
export type SubscriptionProvider = z.infer<typeof SubscriptionProviderSchema>;

export const AiSignInSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("api_key"),
    provider: AiProviderSchema,
    /** Null for a `custom` one that asks for no key, such as Ollama. */
    apiKey: z.string().nullable(),
    /** Where a `custom` one answers, and null for every other. */
    baseUrl: z.url({ protocol: /^https?$/ }).nullable(),
  }),
  z.object({
    kind: z.literal("subscription"),
    provider: SubscriptionProviderSchema,
    /**
     * For ChatGPT, whose sign-in the dashboard keeps. Null where a program on
     * the agent's machine keeps it: Claude Code, or Grok.
     */
    accessToken: z.string().nullable(),
    /** When the token has to be asked for again. */
    expiresAt: z.iso.datetime().nullable(),
  }),
]);
export type AiSignIn = z.infer<typeof AiSignInSchema>;

/**
 * GET /conversations/[id]/sign-in: the sign-in as it is now, for a token that
 * expires during a conversation. Null when the Organization has none any more.
 */
export const CurrentSignInSchema = z.object({ ai: AiSignInSchema.nullable() });
export type CurrentSignIn = z.infer<typeof CurrentSignInSchema>;

/** Whoever turns speech into text, on the Organization's own key. */
export const SPEECH_PROVIDERS = ["soniox", "deepgram", "openai"] as const;
export const SpeechProviderSchema = z.enum(SPEECH_PROVIDERS);
export type SpeechProvider = z.infer<typeof SpeechProviderSchema>;

export const SpeechKeySchema = z.object({
  provider: SpeechProviderSchema,
  apiKey: z.string(),
  /** A Soniox key works only in the region of its project. */
  region: z.enum(["us", "eu", "jp", "in"]).nullable(),
});
export type SpeechKey = z.infer<typeof SpeechKeySchema>;
