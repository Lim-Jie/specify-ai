import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  decryptToken,
  encryptToken,
  getJiraTokenStorageProblem,
  isJiraTokenReadable,
} from "./token-crypto";

const JIRA_KEY = "a".repeat(64);
const VOICE_KEY = "b".repeat(64);

function setKeys(jiraKey: string, voiceKey: string) {
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", jiraKey);
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", voiceKey);
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Jira token storage", () => {
  it("keeps a token readable after the Jira key is added", () => {
    setKeys("", VOICE_KEY);
    const stored = encryptToken("api-token");

    setKeys(JIRA_KEY, VOICE_KEY);
    expect(decryptToken(stored)).toBe("api-token");
    expect(stored).not.toContain("api-token");
  });

  it("stores with the Jira key when both are set", () => {
    setKeys(JIRA_KEY, VOICE_KEY);
    const stored = encryptToken("api-token");

    setKeys(JIRA_KEY, "");
    expect(decryptToken(stored)).toBe("api-token");
    setKeys("", VOICE_KEY);
    expect(isJiraTokenReadable(stored)).toBe(false);
  });

  it("names the variables to set when there is no key", () => {
    setKeys("", "");

    expect(getJiraTokenStorageProblem()).toMatch(
      /JIRA_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY/,
    );
    expect(() => encryptToken("api-token")).toThrow();
  });

  it("names the variable that holds no valid key", () => {
    setKeys("too-short", VOICE_KEY);

    expect(getJiraTokenStorageProblem()).toMatch(
      /^JIRA_TOKEN_ENCRYPTION_KEY is not a valid key/,
    );
  });

  it("has nothing to report with a valid key", () => {
    setKeys("", VOICE_KEY);

    expect(getJiraTokenStorageProblem()).toBeNull();
  });

  it("refuses to start on the cloud without the Jira key", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    setKeys("", VOICE_KEY);
    vi.resetModules();

    await expect(import("./token-crypto")).rejects.toThrow(
      /JIRA_TOKEN_ENCRYPTION_KEY/,
    );
  });
});
