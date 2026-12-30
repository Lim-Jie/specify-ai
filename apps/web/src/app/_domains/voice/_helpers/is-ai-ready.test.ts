import { describe, expect, it } from "vitest";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import { isAiReady } from "./is-ai-ready";

const setup = (isOnGrok: boolean, isReady = true) =>
  ({
    isAiReady: isReady,
    subscriptions: { grok: { isInUse: isOnGrok } },
  }) as GetAssistantSetupOutput;
const signedIn = { isSignedIn: true, plan: null };
const signedOut = { isSignedIn: false, plan: null };

describe("isAiReady", () => {
  it("asks for the Grok sign-in while Grok is in use", () => {
    expect(isAiReady(setup(true), signedIn)).toBe(true);
    expect(isAiReady(setup(true), signedOut)).toBe(false);
    expect(isAiReady(setup(true), null)).toBe(false);
  });

  it("is not ready with a program that the agent refused", () => {
    expect(isAiReady(setup(true, false), signedIn)).toBe(false);
  });

  it("leaves everything else as it is", () => {
    expect(isAiReady(setup(false), null)).toBe(true);
    expect(isAiReady(setup(false, false), signedIn)).toBe(false);
    const server = { isAiReady: true, subscriptions: null };
    expect(isAiReady(server, null)).toBe(true);
  });
});
