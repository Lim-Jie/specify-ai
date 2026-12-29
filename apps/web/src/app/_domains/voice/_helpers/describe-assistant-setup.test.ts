import { describe, expect, it } from "vitest";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import {
  describeAfterRemoval,
  describeAiState,
  describeSpeechState,
} from "./describe-assistant-setup";

type Setup = Parameters<typeof describeAiState>[0];

const claude = { kind: "subscription", provider: "anthropic" } as const;
const mistral = { kind: "api_key", provider: "mistral" } as const;

const setup = (more: Partial<Setup> = {}): Setup => ({
  inUse: null,
  successor: null,
  keys: [],
  subscriptions: null,
  hasServerKey: false,
  isAiReady: false,
  ...more,
});

const plans = (isClaudeReady: boolean) =>
  ({
    claude: { isReady: isClaudeReady },
    chatGpt: { isReady: false },
    grok: { isReady: false },
  }) as GetAssistantSetupOutput["subscriptions"];

describe("describeAiState", () => {
  it.each([
    [{ inUse: claude, isAiReady: true }, "Runs on your Claude subscription."],
    [{ inUse: mistral, isAiReady: true }, "Runs on your Mistral key."],
    [
      { hasServerKey: true, isAiReady: true },
      "Runs on the voice server's own key.",
    ],
    [{ inUse: claude }, "Not set up yet."],
    [{}, "Not set up yet."],
    [{ inUse: mistral }, "Off: your Mistral key cannot be used."],
  ])("says of %j: %s", (facts, expected) => {
    expect(describeAiState(setup(facts))).toBe(expected);
  });
});

describe("describeSpeechState", () => {
  const key = {
    provider: "soniox",
    region: "eu",
    lastFour: "WXYZ",
    savedAt: new Date(0),
    isReady: true,
  } as const;

  it.each([
    [{ key, server: "deepgram" }, "Listens with your Soniox key."],
    [
      { key: { ...key, isReady: false }, server: null },
      "Off: your Soniox key cannot be read.",
    ],
    [
      { key: null, server: "deepgram" },
      "Listens with the voice server's own Deepgram key.",
    ],
    [
      { key: null, server: "local" },
      "Listens with the recognizer of the voice server.",
    ],
    [{ key: null, server: null }, "Not set up yet."],
  ] as const)("says of %j: %s", (speech, expected) => {
    expect(describeSpeechState(speech)).toBe(expected);
  });
});

describe("describeAfterRemoval", () => {
  it("names what goes on, takes over, or that nothing does", () => {
    const stops =
      "The voice assistant stops until you connect another provider.";
    const chosen = setup({ inUse: mistral, successor: claude });
    expect(describeAfterRemoval(chosen, claude)).toBe(
      "The voice assistant goes on with your Mistral key.",
    );
    expect(
      describeAfterRemoval({ ...chosen, subscriptions: plans(true) }, mistral),
    ).toBe("The voice assistant switches to your Claude subscription.");
    expect(
      describeAfterRemoval({ ...chosen, subscriptions: plans(false) }, mistral),
    ).toBe(stops);
    expect(describeAfterRemoval(setup({ inUse: mistral }), mistral)).toBe(
      stops,
    );
    expect(
      describeAfterRemoval(
        setup({ inUse: mistral, hasServerKey: true }),
        mistral,
      ),
    ).toBe("The voice assistant switches to the voice server's own key.");
  });
});
