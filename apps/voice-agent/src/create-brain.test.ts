import { describe, expect, it } from "vitest";

import type { Login } from "./login.js";
import { ClaudeBrain } from "./claude/claude-brain.js";
import { brainsOf } from "./create-brain.js";
import { GrokBrain } from "./grok/grok-brain.js";
import { ProviderBrain } from "./providers/provider-brain.js";

function brainFor(login: Login | null) {
  const createBrain = brainsOf({
    login,
    effort: "low",
    dataDir: "/nowhere",
    askAgain: () => Promise.resolve(null),
    onLog: () => undefined,
  });
  return createBrain({
    role: "consultant",
    model: "a-model",
    systemPrompt: "",
    tools: [],
    history: [],
    resume: null,
    onSessionId: () => undefined,
    onUsage: () => undefined,
  });
}

const XAI_KEY = {
  kind: "api-key",
  provider: "xai",
  apiKey: "their-key",
  baseUrl: null,
} as const;

describe("brainsOf", () => {
  it.each([
    [{ kind: "local", provider: "anthropic" }, ClaudeBrain],
    [{ kind: "local", provider: "xai" }, GrokBrain],
    [XAI_KEY, ProviderBrain],
  ] as const)("runs %o on its own brain", (login, brain) => {
    expect(brainFor(login)).toBeInstanceOf(brain);
  });

  it("answers that nothing is connected without a login", async () => {
    const outcome = brainFor(null).ask({
      model: "a-model",
      prompt: () => "Hello.",
      signal: new AbortController().signal,
      onText: () => undefined,
      onToolStart: () => undefined,
    });
    expect(await outcome).toEqual({ kind: "failed", failure: "not_connected" });
  });
});
