import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readGitHubAppSettings } from "./github-app-settings";

const SETTINGS = {
  GITHUB_APP_ID: "7",
  GITHUB_PRIVATE_KEY: "line one\\nline two",
  GITHUB_CLIENT_ID: "Iv1.client",
  GITHUB_CLIENT_SECRET: "client-secret",
  GITHUB_WEBHOOK_SECRET: "webhook-secret",
};

function stubSettings(settings: Partial<typeof SETTINGS>) {
  for (const name of Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]) {
    vi.stubEnv(name, settings[name] ?? "");
  }
}

beforeEach(() => stubSettings(SETTINGS));
afterEach(() => vi.unstubAllEnvs());

describe("readGitHubAppSettings", () => {
  it("answers null when no setting has a value", () => {
    stubSettings({});
    expect(readGitHubAppSettings()).toBeNull();
  });

  it("reads a complete App, with the line breaks of its key restored", () => {
    expect(readGitHubAppSettings()).toEqual({
      app: {
        appId: "7",
        privateKey: "line one\nline two",
        clientId: "Iv1.client",
        clientSecret: "client-secret",
        webhookSecret: "webhook-secret",
      },
      missing: [],
    });
  });

  it("keeps an App that can write issues but not connect accounts", () => {
    stubSettings({ GITHUB_APP_ID: "7", GITHUB_PRIVATE_KEY: "key" });

    expect(readGitHubAppSettings()).toEqual({
      app: expect.objectContaining({ clientId: null, clientSecret: null }),
      missing: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
    });
  });

  it("names what is missing when a single setting is left", () => {
    stubSettings({ GITHUB_WEBHOOK_SECRET: "webhook-secret" });

    expect(readGitHubAppSettings()).toEqual({
      app: null,
      missing: [
        "GITHUB_APP_ID",
        "GITHUB_PRIVATE_KEY",
        "GITHUB_CLIENT_ID",
        "GITHUB_CLIENT_SECRET",
      ],
    });
  });
});
