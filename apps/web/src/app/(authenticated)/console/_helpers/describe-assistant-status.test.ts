import type { GetAssistantSetupOutput } from "@/app/_domains/voice/_services/get-assistant-setup";
import { describe, expect, it } from "vitest";
import { describeAssistantStatus } from "./describe-assistant-status";

type Setup = GetAssistantSetupOutput;
type Plans = NonNullable<Setup["subscriptions"]>;

const claude = { kind: "subscription", provider: "anthropic" } as const;
const chatGpt = { kind: "subscription", provider: "openai" } as const;
const grok = { kind: "subscription", provider: "xai" } as const;
const mistral = { kind: "api_key", provider: "mistral" } as const;

const plans = (more: Partial<Record<keyof Plans, object>> = {}) =>
  ({
    claude: { isInUse: false, ...more.claude },
    chatGpt: { isInUse: false, ...more.chatGpt },
    grok: { isInUse: false, ...more.grok },
  }) as Plans;

/** On a server without anything, unless told otherwise. */
const describeFor = (
  setup: Partial<Setup>,
  ...grokSignIn: [{ isSignedIn: boolean; plan: string | null }?]
) =>
  describeAssistantStatus(
    {
      canUpdate: true,
      canStore: true,
      inUse: null,
      successor: null,
      keys: [],
      subscriptions: null,
      speech: { key: null, server: "deepgram" },
      hasServerKey: false,
      isAiReady: false,
      isSpeechReady: true,
      ...setup,
    },
    ...grokSignIn,
  );

describe("describeAssistantStatus", () => {
  it("names what answers and what listens, quietly", () => {
    expect(describeFor({ inUse: mistral, isAiReady: true })).toMatchObject({
      icon: mistral,
      title: "Mistral key",
      description: "Listens with the voice server's own Deepgram key.",
      needsAction: false,
    });
    expect(describeFor({ hasServerKey: true, isAiReady: true })).toMatchObject({
      icon: "server",
      title: "The voice server's own key",
      needsAction: false,
    });
  });

  it("shows the plan of the subscription in use", () => {
    const subscriptions = plans({
      claude: { isInUse: true, signIn: { isSignedIn: true, plan: "Max" } },
    });
    expect(
      describeFor({ inUse: claude, isAiReady: true, subscriptions }),
    ).toMatchObject({ title: "Claude subscription", plan: "Max" });
  });

  it("warns when the plan's limit is reached, with nothing to connect", () => {
    const subscriptions = plans({
      claude: { isInUse: true, planUsage: { status: "rejected", windows: [] } },
    });
    expect(
      describeFor({ inUse: claude, isAiReady: true, subscriptions }),
    ).toMatchObject({
      title: "Claude subscription limit reached",
      needsAction: false,
    });
  });

  it("asks for an AI provider, in the way this instance can have one", () => {
    expect(describeFor({})).toMatchObject({
      title: "No AI provider",
      description: "Add an API key to run the voice assistant.",
      action: "Set up",
      needsAction: true,
    });
    // Claude's sign-in is what nobody has to choose, so its absence is no fault.
    const subscriptions = plans({ claude: { isInUse: true, signIn: null } });
    expect(describeFor({ inUse: claude, subscriptions })).toMatchObject({
      title: "No AI provider",
      description: "Sign in with a subscription or add an API key.",
    });
    expect(describeFor({ canUpdate: false })).toMatchObject({
      description: "An owner or admin can connect one.",
      action: "View",
    });
  });

  it("names the plan that the Grok program is signed in to", () => {
    const setup = {
      inUse: grok,
      subscriptions: plans({ grok: { isInUse: true } }),
    };
    const signIn = { isSignedIn: true, plan: "SuperGrok" };
    expect(describeFor({ ...setup, isAiReady: true }, signIn)).toMatchObject({
      title: "Grok subscription",
      plan: "SuperGrok",
    });
    expect(describeFor(setup)).toMatchObject({
      title: "The Grok subscription can't be used",
      action: "Fix",
    });
  });

  it("asks to connect again what no longer works", () => {
    const keys = [{ provider: "mistral", isInUse: true }] as Setup["keys"];
    expect(describeFor({ inUse: mistral, keys })).toMatchObject({
      icon: "warning",
      title: "The Mistral key can't be used",
      action: "Fix",
      needsAction: true,
    });
    const subscriptions = plans({ chatGpt: { isInUse: true } });
    expect(
      describeFor({ inUse: chatGpt, subscriptions, canUpdate: false }),
    ).toMatchObject({
      title: "The ChatGPT subscription can't be used",
      action: "View",
    });
  });

  it("asks for a speech-to-text key once something answers", () => {
    const speech = { key: null, server: null };
    const setup = { speech, isSpeechReady: false };
    expect(
      describeFor({ ...setup, inUse: mistral, isAiReady: true }),
    ).toMatchObject({
      title: "No speech-to-text key",
      anchor: "speech-to-text",
      needsAction: true,
    });
    expect(describeFor(setup)).toMatchObject({ anchor: "ai" });
  });
});
