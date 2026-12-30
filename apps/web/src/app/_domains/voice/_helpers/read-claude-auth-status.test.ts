import { describe, expect, it } from "vitest";
import { readClaudeAuthStatus } from "./read-claude-auth-status";

const signedIn = {
  loggedIn: true,
  authMethod: "claude.ai",
  email: "someone@example.com",
  orgName: "Example",
  subscriptionType: "max",
};

describe("readClaudeAuthStatus", () => {
  it("keeps whether it is signed in and the plan, and nothing that names anyone", () => {
    expect(readClaudeAuthStatus(JSON.stringify(signedIn))).toEqual({
      isSignedIn: true,
      plan: "Max",
    });
  });

  it("names no plan when signed out or when Claude Code gives none", () => {
    expect(readClaudeAuthStatus('{"loggedIn":false}')).toEqual({
      isSignedIn: false,
      plan: null,
    });
    expect(
      readClaudeAuthStatus(
        JSON.stringify({ ...signedIn, subscriptionType: null }),
      ),
    ).toEqual({ isSignedIn: true, plan: null });
  });

  it.each([[""], ["command not found"], ['{"status":"ok"}']])(
    "is null for output that is no status: %j",
    (output) => {
      expect(readClaudeAuthStatus(output)).toBeNull();
    },
  );
});
