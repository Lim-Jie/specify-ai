import type { AiSignIn, Effort } from "@workspace/voice-protocol";
import type { LanguageModel, streamText } from "ai";
import { randomUUID } from "node:crypto";

import type { ProviderLogin } from "../login.js";
import { PlanSignIn } from "./plan-sign-in.js";

type Settings = Pick<
  Parameters<typeof streamText>[0],
  "reasoning" | "providerOptions"
>;
type ToModel = (modelId: string) => LanguageModel;
type Access = {
  apiKey: string;
  baseUrl: string | null;
  fetch: typeof fetch | undefined;
};

/** How hard a model is asked to think. Null leaves it to the provider. */
type Thinking = Effort | "none" | null;

/**
 * Loaded when needed, since a conversation runs on one of them. Each address is
 * the provider's own, whatever the environment of this service holds.
 */
const PROVIDERS: Record<
  ProviderLogin["provider"],
  (access: Access) => Promise<ToModel>
> = {
  openai: async ({ apiKey, fetch }) => {
    const { createOpenAI } = await import("@ai-sdk/openai");
    const baseURL = "https://api.openai.com/v1";
    return createOpenAI({ apiKey, baseURL, fetch }).responses;
  },
  xai: async ({ apiKey, fetch }) => {
    const { createXai } = await import("@ai-sdk/xai");
    return createXai({ apiKey, fetch }).responses;
  },
  google: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/google")).createGoogle({ apiKey, fetch }),
  mistral: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/mistral")).createMistral({ apiKey, fetch }),
  deepseek: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/deepseek")).createDeepSeek({ apiKey, fetch }),
  groq: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/groq")).createGroq({ apiKey, fetch }),
  openrouter: async ({ apiKey, fetch }) => {
    const { createOpenRouter } = await import("@openrouter/ai-sdk-provider");
    return createOpenRouter({ apiKey, fetch }).chat;
  },
  together: async ({ apiKey, fetch }) => {
    const { createTogetherAI } = await import("@ai-sdk/togetherai");
    const baseURL = "https://api.together.ai/v1";
    return createTogetherAI({ apiKey, baseURL, fetch });
  },
  fireworks: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/fireworks")).createFireworks({ apiKey, fetch }),
  moonshot: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/moonshotai")).createMoonshotAI({ apiKey, fetch }),
  zai: async ({ apiKey, fetch }) =>
    (await import("@ai-sdk/zai")).createZai({ apiKey, fetch }),
  custom: async ({ apiKey, baseUrl, fetch }) => {
    const [
      { createOpenAICompatible },
      { extractReasoningMiddleware, wrapLanguageModel },
    ] = await Promise.all([import("@ai-sdk/openai-compatible"), import("ai")]);
    const provider = createOpenAICompatible({
      name: "custom",
      baseURL: baseUrl ?? "",
      ...(apiKey !== "" && { apiKey }),
      includeUsage: true,
      fetch,
    });
    // Some servers leave what the model thinks in its answer, to be read aloud.
    const middleware = extractReasoningMiddleware({ tagName: "think" });
    return (modelId) =>
      wrapLanguageModel({ model: provider(modelId), middleware });
  },
};

type ProviderModelsInput = {
  login: ProviderLogin;
  effort: Effort;
  /** The sign-in as the dashboard has it now, for a ChatGPT plan. */
  askAgain: () => Promise<AiSignIn | null>;
  onLog: (message: string, error?: unknown) => void;
  fetchFn?: typeof fetch;
};

/** The models of what the assistant runs on, for both of its brains. */
export class ProviderModels {
  readonly login: ProviderLogin;
  readonly #input: ProviderModelsInput;
  readonly #plan: PlanSignIn | null;
  /** What a model refused, it is not asked for again. */
  readonly #thinking = new Map<string, Thinking[]>();
  /** Sends the next request to where the last one is still remembered. */
  readonly #cacheKey = randomUUID();

  constructor(input: ProviderModelsInput) {
    const { login, askAgain, onLog } = input;
    this.login = login;
    this.#input = input;
    this.#plan =
      login.kind === "plan" ? new PlanSignIn({ login, askAgain, onLog }) : null;
  }

  /** Loads the provider's code. */
  async load() {
    await this.#connect("not-used");
  }

  async request(modelId: string): Promise<Settings & { model: LanguageModel }> {
    const toModel = await this.#connect(await this.#secret());
    return {
      model: toModel(modelId),
      ...settingsFor(this.login, {
        modelId,
        thinking: this.#thinkingOf(modelId)[0] ?? null,
        cacheKey: this.#cacheKey,
      }),
    };
  }

  /**
   * After a model refused how hard it was asked to think. False when there is
   * nothing left to ask less of.
   */
  thinkOtherwise(modelId: string) {
    const [refused, ...left] = this.#thinkingOf(modelId);
    this.#thinking.set(modelId, left);
    return refused !== undefined;
  }

  /** The lowest effort of the dashboard stands for the least there is. */
  #thinkingOf(modelId: string): Thinking[] {
    const { effort } = this.#input;
    const wanted: Thinking[] = effort === "low" ? ["none", "low"] : [effort];
    return this.#thinking.get(modelId) ?? wanted;
  }

  #connect(apiKey: string) {
    const { login, fetchFn } = this.#input;
    const baseUrl = login.kind === "api-key" ? login.baseUrl : null;
    return PROVIDERS[login.provider]({ apiKey, baseUrl, fetch: fetchFn });
  }

  #secret() {
    const { login } = this.#input;
    if (this.#plan) return this.#plan.token();
    return login.kind === "api-key" ? (login.apiKey ?? "") : "";
  }
}

type Wanted = { modelId: string; thinking: Thinking; cacheKey: string };

/** The package takes a model that is newer than itself for one that can't. */
const OPENAI_THINKS = /^(gpt-([5-9]|\d\d)|o\d)(?!.*-chat)/i;

/** What the providers do not have in common. */
function settingsFor(
  { provider, kind }: ProviderLogin,
  { modelId, thinking, cacheKey }: Wanted,
): Settings {
  // Each provider's package turns it into the closest that the model takes.
  const reasoning = thinking ?? "provider-default";
  switch (provider) {
    case "openai":
      return {
        reasoning,
        providerOptions: {
          openai: {
            store: false,
            reasoningSummary: null,
            promptCacheKey: cacheKey,
            ...(OPENAI_THINKS.test(modelId) && { forceReasoning: true }),
            // A plan refuses the role "system".
            ...(kind === "plan" && { systemMessageMode: "developer" }),
          },
        },
      };
    case "xai":
      return {
        reasoning,
        providerOptions: { xai: { store: false, promptCacheKey: cacheKey } },
      };
    case "openrouter":
      return {
        providerOptions: {
          openrouter: {
            usage: { include: true },
            ...(thinking && { reasoning: { effort: thinking } }),
          },
        },
      };
    case "together":
      return thinking === "none"
        ? { providerOptions: { togetherai: { reasoning: { enabled: false } } } }
        : { reasoning };
    case "zai":
      return zaiSettings(modelId, thinking);
    case "moonshot":
      // The package tells it to stop thinking, which Kimi K3 can't.
      return {
        reasoning:
          thinking === "none" && /^kimi-k3/i.test(modelId) ? "low" : reasoning,
      };
    case "groq":
      // Only Qwen can, and the package leaves the wish out.
      return thinking === "none" && /^qwen\//i.test(modelId)
        ? { providerOptions: { groq: { reasoningEffort: "none" } } }
        : { reasoning };
    default:
      return { reasoning };
  }
}

/** The later ones always think, and know three efforts only. */
const ZAI_CAN_STOP_THINKING = /^glm-(4|5(\.[012])?(-|$))/i;
const ZAI_EFFORTS = {
  none: "low",
  low: "low",
  medium: "high",
  high: "high",
  xhigh: "max",
  max: "max",
} as const;

function zaiSettings(modelId: string, thinking: Thinking): Settings {
  const canStop = ZAI_CAN_STOP_THINKING.test(modelId);
  const isOff = canStop && thinking === "none";
  return {
    ...(thinking && !isOff && { reasoning: ZAI_EFFORTS[thinking] }),
    providerOptions: {
      zai: {
        toolStream: true,
        ...(isOff && { thinking: { type: "disabled" } }),
      },
    },
  };
}
