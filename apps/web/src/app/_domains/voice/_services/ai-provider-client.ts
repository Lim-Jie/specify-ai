import Anthropic from "@anthropic-ai/sdk";
import {
  type AiProvider,
  type OfferedModel,
  offerModels,
  type SpeechKey,
} from "@workspace/voice-protocol";
import { readProviderModels } from "../_helpers/read-provider-models";
import { SONIOX_REGIONS } from "../_helpers/soniox-regions";

/** The voice agent waits five seconds for its start, which this is a part of. */
const LIST_TIMEOUT_MS = 3_000;
/** Somebody looks at a pending button meanwhile. */
const CHECK_TIMEOUT_MS = 8_000;

export type AiProviderKey = {
  provider: AiProvider;
  /** Null for a `custom` one that asks for none. */
  apiKey: string | null;
  /** Of a `custom` one. */
  baseUrl: string | null;
};

/**
 * - `refused`: the provider does not know the key.
 * - `forbidden`: it does, but the key may not ask this.
 * - `not_found`: nothing of the kind at that address.
 * - `no_answer`: nothing learned about the key.
 */
export type ProviderFailure = {
  failure: "refused" | "forbidden" | "not_found" | "no_answer";
  /** Null when no answer came at all. */
  httpStatus: number | null;
};

type ProviderApi = {
  modelsUrl: string;
  /** Asked before the list, where the list is given to anybody. */
  checkUrl?: string;
  keyHeader?: "x-goog-api-key";
};

const PROVIDER_APIS: Record<
  Exclude<AiProvider, "anthropic" | "custom">,
  ProviderApi
> = {
  openai: { modelsUrl: "https://api.openai.com/v1/models" },
  google: {
    modelsUrl:
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    keyHeader: "x-goog-api-key",
  },
  xai: {
    modelsUrl: "https://api.x.ai/v1/models",
    checkUrl: "https://api.x.ai/v1/api-key",
  },
  mistral: { modelsUrl: "https://api.mistral.ai/v1/models" },
  deepseek: { modelsUrl: "https://api.deepseek.com/models" },
  groq: { modelsUrl: "https://api.groq.com/openai/v1/models" },
  openrouter: {
    modelsUrl: "https://openrouter.ai/api/v1/models",
    checkUrl: "https://openrouter.ai/api/v1/key",
  },
  together: { modelsUrl: "https://api.together.ai/v1/models" },
  fireworks: { modelsUrl: "https://api.fireworks.ai/inference/v1/models" },
  moonshot: { modelsUrl: "https://api.moonshot.ai/v1/models" },
  zai: { modelsUrl: "https://api.z.ai/api/paas/v4/models" },
};

/** The models a key can use, which also proves it, or why there is no list. */
export async function fetchProviderModels(
  key: AiProviderKey,
  { isCheck = false } = {},
): Promise<{ failure: null; models: OfferedModel[] } | ProviderFailure> {
  const timeout = isCheck ? CHECK_TIMEOUT_MS : LIST_TIMEOUT_MS;
  if (key.provider === "anthropic") return fetchClaudeModels(key, timeout);

  const api = getApi(key.provider, key.baseUrl);
  const headers = getHeaders(key, api);
  if (isCheck && api.checkUrl) {
    const proof = await ask(api.checkUrl, headers, timeout);
    if (proof.failure) return proof;
  }
  const answer = await ask(api.modelsUrl, headers, timeout);
  if (answer.failure) return answer;
  const models = readProviderModels(key.provider, answer.body);
  return models
    ? { failure: null, models }
    : { failure: "not_found", httpStatus: 200 };
}

/** Null once the service that turns speech into text knows the key. */
export async function checkSpeechProviderKey({
  provider,
  apiKey,
  region,
}: SpeechKey): Promise<ProviderFailure | null> {
  const bearer = { Authorization: `Bearer ${apiKey}` };
  const requests = {
    soniox: {
      url: `https://${SONIOX_REGIONS[region ?? "us"].host}/v1/models`,
      headers: bearer,
    },
    deepgram: {
      url: "https://api.deepgram.com/v1/projects",
      headers: { Authorization: `Token ${apiKey}` },
    },
    openai: { url: PROVIDER_APIS.openai.modelsUrl, headers: bearer },
  };
  const { url, headers } = requests[provider];
  const answer = await ask(url, headers, CHECK_TIMEOUT_MS);
  return answer.failure ? answer : null;
}

function getApi(
  provider: Exclude<AiProvider, "anthropic">,
  baseUrl: string | null,
): ProviderApi {
  if (provider !== "custom") return PROVIDER_APIS[provider];
  return { modelsUrl: `${baseUrl?.replace(/\/+$/, "") ?? ""}/models` };
}

function getHeaders(
  { apiKey }: AiProviderKey,
  { keyHeader }: ProviderApi,
): Record<string, string> {
  if (apiKey === null) return {};
  return keyHeader
    ? { [keyHeader]: apiKey }
    : { Authorization: `Bearer ${apiKey}` };
}

async function ask(
  url: string,
  headers: Record<string, string>,
  timeout: number,
): Promise<{ failure: null; body: unknown } | ProviderFailure> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", ...headers },
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
      // A key goes to the address it is for, and nowhere that one points to.
      redirect: "error",
    });
    if (response.ok) return { failure: null, body: await response.json() };
    // What it says is left unread: it can repeat the key.
    await response.body?.cancel();
    return describeFailure(response.status);
  } catch {
    return describeFailure(null);
  }
}

async function fetchClaudeModels(
  { apiKey }: AiProviderKey,
  timeout: number,
): Promise<{ failure: null; models: OfferedModel[] } | ProviderFailure> {
  try {
    const claude = new Anthropic({ apiKey, timeout, maxRetries: 0 });
    // The most one page holds, which is far more than there are.
    const { data } = await claude.models.list({ limit: 1000 });
    return { failure: null, models: offerModels(data) };
  } catch (error) {
    const status: unknown =
      error instanceof Anthropic.APIError ? error.status : undefined;
    return describeFailure(typeof status === "number" ? status : null);
  }
}

// xAI and Google answer an unknown key with a 400, the others with a 401.
function describeFailure(httpStatus: number | null): ProviderFailure {
  if (httpStatus === 400 || httpStatus === 401) {
    return { failure: "refused", httpStatus };
  }
  if (httpStatus === 403) return { failure: "forbidden", httpStatus };
  if (httpStatus === 404 || httpStatus === 405) {
    return { failure: "not_found", httpStatus };
  }
  return { failure: "no_answer", httpStatus };
}
