import { describe, expect, it } from "vitest";
import { buildGitHubAppManifest } from "./build-github-app-manifest";

const BASE_URL = "https://feedback.example.com";

describe("buildGitHubAppManifest", () => {
  it("sends every return to this server's own address", () => {
    expect(buildGitHubAppManifest(BASE_URL)).toMatchObject({
      url: BASE_URL,
      redirect_url: `${BASE_URL}/api/github/app`,
      callback_urls: [`${BASE_URL}/api/github/setup`],
      setup_url: `${BASE_URL}/api/github/setup`,
      hook_attributes: { url: `${BASE_URL}/api/webhooks/github`, active: true },
      default_events: ["issues"],
    });
  });

  it("asks for a private App with access to issues alone", () => {
    expect(buildGitHubAppManifest(BASE_URL)).toMatchObject({
      public: false,
      default_permissions: { issues: "write", metadata: "read" },
    });
  });

  it("asks for no webhook when GitHub cannot reach the server", () => {
    const manifest = buildGitHubAppManifest("http://localhost:3000");

    expect(manifest).not.toHaveProperty("hook_attributes");
    expect(manifest).not.toHaveProperty("default_events");
  });

  it("keeps the name within the 34 characters GitHub allows", () => {
    const { name } = buildGitHubAppManifest(
      "https://a-very-long-name-for-a-server.example.com",
    );

    expect(name).toMatch(/^Specify a-very-long-name-for-.* [\da-f]{4}$/);
    expect(name.length).toBeLessThanOrEqual(34);
  });
});
