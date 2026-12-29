import {
  type AiConnectionRef,
  getConnectionName,
} from "@/app/_domains/voice/_helpers/ai-connection-ref";
import { describeSpeechState } from "@/app/_domains/voice/_helpers/describe-assistant-setup";
import type { GetAssistantSetupOutput } from "@/app/_domains/voice/_services/get-assistant-setup";
import type { ProgramSignIn } from "@/app/_domains/voice/_types/program-sign-in";

export type AssistantStatusLine = {
  /** The connection that answers, or what stands in its place. */
  icon: AiConnectionRef | "server" | "none" | "warning";
  title: string;
  plan?: string | null;
  description: string;
  action: string;
  /** The part of the Integrations page that settles it. */
  anchor: "ai" | "speech-to-text";
  /** Somebody has to connect something before the assistant works. */
  needsAction: boolean;
};

/** What the voice assistant runs on, or what it lacks, in one line. */
export function describeAssistantStatus(
  setup: GetAssistantSetupOutput,
  grokSignIn: ProgramSignIn | null = null,
): AssistantStatusLine {
  const { inUse, canUpdate, isAiReady, isSpeechReady, speech } = setup;
  if (!isAiReady) return describeMissingAi(setup);

  if (isClaudePlanUsedUp(setup)) {
    return {
      icon: "warning",
      title: "Claude subscription limit reached",
      description: "The voice assistant is off until the limit resets.",
      action: canUpdate ? "Use another" : "View",
      anchor: "ai",
      // Claude is connected, and the limit resets on its own.
      needsAction: false,
    };
  }
  if (!isSpeechReady) {
    return {
      icon: "warning",
      title: "No speech-to-text key",
      description: canUpdate
        ? "People can type to the voice assistant, but not talk."
        : "People can type to the voice assistant, but not talk, until an owner or admin adds one.",
      action: canUpdate ? "Add key" : "View",
      anchor: "speech-to-text",
      needsAction: true,
    };
  }
  return {
    icon: inUse ?? "server",
    title: inUse ? getConnectionName(inUse) : "The voice server's own key",
    plan: getPlan(setup, grokSignIn),
    description: describeSpeechState(speech),
    action: "Manage",
    anchor: "ai",
    needsAction: false,
  };
}

function describeMissingAi({
  inUse,
  keys,
  subscriptions,
  canUpdate,
}: GetAssistantSetupOutput): AssistantStatusLine {
  const isKept =
    keys.some((key) => key.isInUse) || subscriptions?.chatGpt.isInUse;
  // Something was connected, and no longer works.
  if (inUse && (isKept || subscriptions?.grok.isInUse)) {
    return {
      icon: "warning",
      title: `The ${getConnectionName(inUse)} can't be used`,
      description: canUpdate
        ? "Connect it again to turn the voice assistant back on."
        : "The voice assistant is off until an owner or admin connects it again.",
      action: canUpdate ? "Fix" : "View",
      anchor: "ai",
      needsAction: true,
    };
  }
  return {
    icon: "none",
    title: "No AI provider",
    description: describeNextStep({ canUpdate, hasPlans: !!subscriptions }),
    action: canUpdate ? "Set up" : "View",
    anchor: "ai",
    needsAction: true,
  };
}

function describeNextStep({
  canUpdate,
  hasPlans,
}: {
  canUpdate: boolean;
  hasPlans: boolean;
}) {
  if (!canUpdate) return "An owner or admin can connect one.";
  return hasPlans
    ? "Sign in with a subscription or add an API key."
    : "Add an API key to run the voice assistant.";
}

function isClaudePlanUsedUp({ subscriptions }: GetAssistantSetupOutput) {
  const claude = subscriptions?.claude;
  return claude?.isInUse === true && claude.planUsage?.status === "rejected";
}

function getPlan(
  { subscriptions }: GetAssistantSetupOutput,
  grokSignIn: ProgramSignIn | null,
) {
  if (subscriptions?.claude.isInUse) return subscriptions.claude.signIn?.plan;
  return subscriptions?.grok.isInUse ? grokSignIn?.plan : null;
}
