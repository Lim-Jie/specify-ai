import { AI_PROVIDERS } from "@workspace/voice-protocol";
import { describe, expect, it } from "vitest";

import { spokenFailure } from "./spoken-failure.js";

const CLAUDE_KEY = { provider: "anthropic", kind: "api-key" } as const;
const SERVER_KEY = { provider: "anthropic", kind: "server-key" } as const;
const CLAUDE_CODE = { provider: "anthropic", kind: "local" } as const;
const GROK_PROGRAM = { provider: "xai", kind: "local" } as const;
const GEMINI = { provider: "google", kind: "api-key" } as const;
const CHATGPT = { provider: "openai", kind: "plan" } as const;

describe("spokenFailure", () => {
  it("asks the owner for an AI provider when there is none", () => {
    expect(spokenFailure("not_connected", null)).toMatch(/Integrations page/);
    expect(spokenFailure("not_connected", CHATGPT)).toMatch(
      /Integrations page/,
    );
  });

  it("points a refused key to the dashboard, by the name of its provider", () => {
    expect(spokenFailure("authentication_failed", CLAUDE_KEY)).toMatch(
      /check the Claude API key on the Integrations page/,
    );
    expect(spokenFailure("authentication_failed", GEMINI)).toMatch(
      /check the Gemini API key on the Integrations page/,
    );
  });

  it("points a refused server key to the server, which the dashboard can't show", () => {
    for (const failure of ["authentication_failed", "billing_error"] as const) {
      const spoken = spokenFailure(failure, SERVER_KEY);
      expect(spoken).toMatch(/Specify server/);
      expect(spoken).not.toMatch(/dashboard/);
    }
  });

  it("asks the owner of this computer to sign in to its program", () => {
    expect(spokenFailure("authentication_failed", CLAUDE_CODE)).toMatch(
      /claude auth login/,
    );
    for (const failure of ["authentication_failed", "not_connected"] as const) {
      expect(spokenFailure(failure, GROK_PROGRAM)).toMatch(/run grok login/);
    }
  });

  it("names Grok when its program did not pass the check", () => {
    expect(spokenFailure("unsafe", GROK_PROGRAM)).toMatch(
      /Grok program could not be verified.*xAI API key.*Integrations page/,
    );
    expect(spokenFailure("unsafe", CLAUDE_CODE)).not.toMatch(/Grok/);
  });

  it("tells a spent key from a spent subscription", () => {
    expect(spokenFailure("billing_error", CLAUDE_KEY)).toMatch(/out of credit/);
    expect(spokenFailure("rate_limit", CLAUDE_CODE)).toMatch(/subscription/);
    expect(spokenFailure("rate_limit", CLAUDE_KEY)).not.toMatch(/subscription/);
  });

  it("says what to do about a ChatGPT plan", () => {
    expect(spokenFailure("billing_error", CHATGPT)).toMatch(/Manage usage/);
    expect(spokenFailure("authentication_failed", CHATGPT)).toMatch(
      /sign in to ChatGPT again/,
    );
    expect(spokenFailure("oauth_org_not_allowed", CHATGPT)).toMatch(
      /choose another AI provider/,
    );
  });

  it("does not ask for a request again that was refused as invalid", () => {
    const spoken = spokenFailure("invalid_request", CLAUDE_KEY);
    expect(spoken).toMatch(/tell the site's owner/);
    expect(spoken).not.toMatch(/again/);
  });

  it("never names Claude to somebody who runs on another provider", () => {
    const others = AI_PROVIDERS.filter((name) => name !== "anthropic");
    for (const provider of others) {
      for (const failure of ["overloaded", "model_not_found"] as const) {
        const login = { provider, kind: "api-key" } as const;
        expect(spokenFailure(failure, login)).not.toMatch(/Claude|Anthropic/);
      }
    }
    expect(spokenFailure("unknown", GEMINI)).toMatch(/say that again/);
  });
});
