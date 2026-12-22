import { describe, expect, it } from "vitest";
import { decideClaudeSignIn } from "./decide-claude-sign-in";

describe("decideClaudeSignIn", () => {
  it("uses the Organization's key before anything else", () => {
    expect(
      decideClaudeSignIn({
        hasApiKey: true,
        isLocalInstance: true,
        isSubscriptionRemoved: false,
      }),
    ).toBe("api-key");
  });

  it("uses the subscription on a local instance without a key", () => {
    expect(
      decideClaudeSignIn({
        hasApiKey: false,
        isLocalInstance: true,
        isSubscriptionRemoved: false,
      }),
    ).toBe("subscription");
  });

  it("stops using the subscription once it is removed", () => {
    expect(
      decideClaudeSignIn({
        hasApiKey: false,
        isLocalInstance: true,
        isSubscriptionRemoved: true,
      }),
    ).toBe("server");
  });

  it("never uses a subscription on a server", () => {
    expect(
      decideClaudeSignIn({
        hasApiKey: false,
        isLocalInstance: false,
        isSubscriptionRemoved: false,
      }),
    ).toBe("server");
  });
});
