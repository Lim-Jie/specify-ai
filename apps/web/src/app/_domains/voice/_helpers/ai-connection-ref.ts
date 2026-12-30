import {
  type AiProvider,
  AiProviderSchema,
  type SubscriptionProvider,
  SubscriptionProviderSchema,
} from "@workspace/voice-protocol";
import { AI_PROVIDER_FACTS, SUBSCRIPTION_NAMES } from "./ai-providers";

/** One way to run the assistant: whose, and paid by a key or by a plan. */
export type AiConnectionRef =
  | { kind: "api_key"; provider: AiProvider }
  | { kind: "subscription"; provider: SubscriptionProvider };

/** As stored in `aiConnectionInUse`, such as `api_key:openai`. */
export function formatConnectionRef({ kind, provider }: AiConnectionRef) {
  return `${kind}:${provider}`;
}

/** A stored kind and provider, or null for one this version does not know. */
export function readConnectionRef(
  kind: string,
  provider: string,
): AiConnectionRef | null {
  if (kind === "api_key") {
    const { data } = AiProviderSchema.safeParse(provider);
    return data ? { kind, provider: data } : null;
  }
  if (kind === "subscription") {
    const { data } = SubscriptionProviderSchema.safeParse(provider);
    return data ? { kind, provider: data } : null;
  }
  return null;
}

/** As in "Claude subscription" or "Mistral key". */
export function getConnectionName(connection: AiConnectionRef) {
  return connection.kind === "subscription"
    ? `${SUBSCRIPTION_NAMES[connection.provider]} subscription`
    : `${AI_PROVIDER_FACTS[connection.provider].name} key`;
}

/** The same in the middle of a sentence. */
export function describeConnectionRef(connection: AiConnectionRef) {
  return `your ${getConnectionName(connection)}`;
}
