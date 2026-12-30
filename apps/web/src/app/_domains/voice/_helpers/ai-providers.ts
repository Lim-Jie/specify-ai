import type {
  AiProvider,
  OfferedModel,
  SpeechProvider,
  SubscriptionProvider,
} from "@workspace/voice-protocol";

type ProviderFacts = {
  /** Whoever gives out the key, with the models people know it by. */
  name: string;
  /** The same in the middle of a sentence. */
  company: string;
  /** Where a key is made. Null for an address of one's own. */
  keysUrl: string | null;
  placeholder: string;
  /** Fast models to begin with, the best first. A person can pick another. */
  startModels: readonly string[];
};

/** The providers of an AI key, in the order they are offered. */
export const AI_PROVIDER_FACTS: Record<AiProvider, ProviderFacts> = {
  anthropic: {
    name: "Anthropic (Claude)",
    company: "Anthropic",
    keysUrl: "https://platform.claude.com/settings/keys",
    placeholder: "sk-ant-...",
    // Claude's model is the instance's, set in Admin.
    startModels: [],
  },
  openai: {
    name: "OpenAI",
    company: "OpenAI",
    keysUrl: "https://platform.openai.com/api-keys",
    placeholder: "sk-...",
    startModels: ["gpt-6.1-terra"],
  },
  google: {
    name: "Google (Gemini)",
    company: "Google",
    keysUrl: "https://aistudio.google.com/apikey",
    placeholder: "AIza...",
    startModels: ["gemini-3.5-flash-lite", "gemini-helium"],
  },
  xai: {
    name: "xAI (Grok)",
    company: "xAI",
    keysUrl: "https://console.x.ai/team/default/api-keys",
    placeholder: "xai-...",
    startModels: ["grok-4.3"],
  },
  mistral: {
    name: "Mistral",
    company: "Mistral",
    keysUrl: "https://console.mistral.ai/api-keys",
    placeholder: "Paste your key",
    startModels: ["mistral-5-flash"],
  },
  deepseek: {
    name: "DeepSeek",
    company: "DeepSeek",
    keysUrl: "https://platform.deepseek.com/api_keys",
    placeholder: "sk-...",
    startModels: ["deepseek-flash"],
  },
  groq: {
    name: "Groq",
    company: "Groq",
    keysUrl: "https://console.groq.com/keys",
    placeholder: "gsk_...",
    startModels: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"],
  },
  openrouter: {
    name: "OpenRouter",
    company: "OpenRouter",
    keysUrl: "https://openrouter.ai/settings/keys",
    placeholder: "sk-or-...",
    startModels: ["google/gemini-helium"],
  },
  together: {
    name: "Together AI",
    company: "Together AI",
    keysUrl: "https://api.together.ai/settings/api-keys",
    placeholder: "Paste your key",
    startModels: ["zai-org/GLM-5.3-Flash"],
  },
  fireworks: {
    name: "Fireworks AI",
    company: "Fireworks AI",
    keysUrl: "https://app.fireworks.ai/settings/users/api-keys",
    placeholder: "fw_...",
    startModels: ["accounts/fireworks/models/glm-5p3-flash"],
  },
  moonshot: {
    name: "Moonshot AI (Kimi)",
    company: "Moonshot AI",
    keysUrl: "https://platform.moonshot.ai/console/api-keys",
    placeholder: "sk-...",
    startModels: ["kimi-k3.2-flash"],
  },
  zai: {
    name: "Z.ai (GLM)",
    company: "Z.ai",
    keysUrl: "https://z.ai/manage-apikey/apikey-list",
    placeholder: "Paste your key",
    startModels: ["glm-5.3-flashx"],
  },
  custom: {
    name: "Other (OpenAI-compatible)",
    company: "The address",
    keysUrl: null,
    placeholder: "Leave empty if it asks for none",
    startModels: [],
  },
};

/** The plans, as people call them. */
export const SUBSCRIPTION_NAMES = {
  anthropic: "Claude",
  openai: "ChatGPT",
  xai: "Grok",
} satisfies Record<SubscriptionProvider, string>;

export const SPEECH_PROVIDER_FACTS: Record<
  SpeechProvider,
  { name: string; keysUrl: string; placeholder: string }
> = {
  soniox: {
    name: "Soniox",
    keysUrl: "https://console.soniox.com",
    placeholder: "Paste your key",
  },
  deepgram: {
    name: "Deepgram",
    keysUrl: "https://console.deepgram.com",
    placeholder: "Paste your key",
  },
  openai: {
    name: "OpenAI",
    keysUrl: "https://platform.openai.com/api-keys",
    placeholder: "sk-...",
  },
};

/** The model a new connection answers with, or null when it lists none. */
export function pickStartModel(
  provider: AiProvider,
  models: readonly OfferedModel[],
): string | null {
  const start = AI_PROVIDER_FACTS[provider].startModels.find((id) =>
    models.some((model) => model.id === id),
  );
  return start ?? models[0]?.id ?? null;
}

/** For a connection whose model was never stored, such as one made offline. */
export function getFallbackModel(provider: AiProvider): string | null {
  return AI_PROVIDER_FACTS[provider].startModels[0] ?? null;
}
