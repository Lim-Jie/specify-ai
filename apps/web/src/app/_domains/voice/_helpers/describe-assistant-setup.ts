import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import {
  type AiConnectionRef,
  describeConnectionRef,
} from "./ai-connection-ref";
import { SPEECH_PROVIDER_FACTS } from "./ai-providers";

type AiFacts = Pick<
  GetAssistantSetupOutput,
  | "inUse"
  | "successor"
  | "keys"
  | "subscriptions"
  | "hasServerKey"
  | "isAiReady"
>;

/** What the assistant answers with, or what keeps it from it. */
export function describeAiState({
  inUse,
  isAiReady,
  hasServerKey,
}: AiFacts): string {
  if (isAiReady) {
    return inUse
      ? `Runs on ${describeConnectionRef(inUse)}.`
      : "Runs on the voice server's own key.";
  }
  // Claude's sign-in is the one that nobody has to choose, so it says nothing.
  const isDefault =
    inUse?.kind === "subscription" && inUse.provider === "anthropic";
  if (!inUse || (isDefault && !hasServerKey)) return "Not set up yet.";
  return `Off: ${describeConnectionRef(inUse)} cannot be used.`;
}

/** What the assistant listens with, or that it does not. */
export function describeSpeechState({
  key,
  server,
}: GetAssistantSetupOutput["speech"]): string {
  if (key && !key.isReady) {
    return `Off: your ${SPEECH_PROVIDER_FACTS[key.provider].name} key cannot be read.`;
  }
  if (key) {
    return `Listens with your ${SPEECH_PROVIDER_FACTS[key.provider].name} key.`;
  }
  if (server === null) return "Not set up yet.";
  return server === "local"
    ? "Listens with the recognizer of the voice server."
    : `Listens with the voice server's own ${SPEECH_PROVIDER_FACTS[server].name} key.`;
}

/** What the assistant does once a connection is removed. */
export function describeAfterRemoval(
  setup: AiFacts,
  { kind, provider }: AiConnectionRef,
): string {
  const { inUse, successor } = setup;
  if (inUse && (inUse.kind !== kind || inUse.provider !== provider)) {
    return `The voice assistant goes on with ${describeConnectionRef(inUse)}.`;
  }
  if (successor) {
    return isReady(setup, successor)
      ? `The voice assistant switches to ${describeConnectionRef(successor)}.`
      : "The voice assistant stops until you connect another provider.";
  }
  return setup.hasServerKey
    ? "The voice assistant switches to the voice server's own key."
    : "The voice assistant stops until you connect another provider.";
}

function isReady(
  { keys, subscriptions }: AiFacts,
  { kind, provider }: AiConnectionRef,
) {
  if (kind === "api_key") {
    return keys.some((key) => key.provider === provider && key.isReady);
  }
  const { claude, chatGpt, grok } = subscriptions ?? {};
  const plans = { anthropic: claude, openai: chatGpt, xai: grok };
  return plans[provider]?.isReady ?? false;
}
