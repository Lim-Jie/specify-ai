import { describe, expect, it } from "vitest";
import { decideAiConnection } from "./decide-ai-connection";

const row = (kind: string, provider: string, day: number) => ({
  kind,
  provider,
  createdAt: new Date(Date.UTC(2026, 11, day)),
});

type Facts = Partial<Parameters<typeof decideAiConnection>[0]>;

function decide(facts: Facts = {}) {
  const connection = decideAiConnection({
    chosen: null,
    stored: [],
    isLocalInstance: true,
    isClaudeSubscriptionRemoved: false,
    ...facts,
  });
  return connection && `${connection.kind}:${connection.provider}`;
}

describe("decideAiConnection", () => {
  describe("while nobody chose, as before there was a choice", () => {
    it.each([true, false])(
      "runs on the Organization's own Claude key, local instance: %s",
      (isLocalInstance) => {
        const stored = [row("api_key", "anthropic", 1)];
        expect(decide({ stored, isLocalInstance })).toBe("api_key:anthropic");
      },
    );

    it("runs on the Claude sign-in of this computer without a key", () => {
      expect(decide()).toBe("subscription:anthropic");
    });

    it("leaves it to the server's own key once that was removed", () => {
      expect(decide({ isClaudeSubscriptionRemoved: true })).toBeNull();
    });

    it("leaves it to the server's own key on a server", () => {
      expect(decide({ isLocalInstance: false })).toBeNull();
    });
  });

  it("runs on what was chosen, however old", () => {
    const stored = [
      row("api_key", "openai", 1),
      row("api_key", "anthropic", 2),
      row("subscription", "openai", 3),
    ];
    expect(decide({ chosen: "api_key:openai", stored })).toBe("api_key:openai");
    expect(decide({ chosen: "subscription:anthropic", stored })).toBe(
      "subscription:anthropic",
    );
  });

  it("runs on what was connected last once the chosen one is gone", () => {
    const stored = [
      row("api_key", "openai", 1),
      row("api_key", "mistral", 2),
      row("api_key", "a-provider-of-later", 3),
    ];
    expect(decide({ chosen: "api_key:groq", stored })).toBe("api_key:mistral");
  });

  it.each(["subscription:openai", "subscription:anthropic", "api_key:custom"])(
    "runs on %s only on a local instance",
    (chosen) => {
      const stored = [
        row("subscription", "openai", 2),
        row("api_key", "custom", 1),
      ];
      expect(decide({ chosen, stored })).toBe(chosen);
      expect(decide({ chosen, stored, isLocalInstance: false })).toBeNull();
    },
  );

  it("does not bring back a Claude sign-in that was removed", () => {
    const chosen = "subscription:anthropic";
    expect(decide({ chosen, isClaudeSubscriptionRemoved: true })).toBeNull();
  });
});
