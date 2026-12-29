import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jiraSiteTestDouble } from "../../_helpers/jira/jira-site-test-double";
import { encryptToken } from "./token-crypto";

const { db } = vi.hoisted(() => ({
  db: {
    projectJiraLink: { findUnique: vi.fn(), update: vi.fn() },
    jiraInstallation: { findUnique: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({ inngest: { send: vi.fn() } }));

const { getJiraWebhookUrl, registerProjectJiraWebhook } =
  await import("./webhook-registration");

let site: ReturnType<typeof jiraSiteTestDouble>;

function seedLink(connectionMethod: string) {
  const jiraInstallation = {
    id: "installation_1",
    organizationId: "org_1",
    cloudId: site.cloudId,
    webhookToken: "webhook-token",
    connectionMethod,
    accessToken: encryptToken("oauth-token"),
    tokenExpiresAt: new Date(Date.now() + 3_600_000),
  };
  db.jiraInstallation.findUnique.mockResolvedValue(jiraInstallation);
  db.projectJiraLink.findUnique.mockResolvedValue({
    id: "link_1",
    jiraProjectId: "10001",
    webhookRegistrationId: null,
    linkHealthIssue: null,
    jiraInstallation,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("JIRA_WEBHOOK_BASE_URL", "");
  vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");
  site = jiraSiteTestDouble();
  site.accept("Bearer oauth-token", { scopes: ["manage:jira-webhook"] });
  vi.stubGlobal("fetch", site.fetch);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("registerProjectJiraWebhook", () => {
  it("registers the webhook of an OAuth connection", async () => {
    seedLink("oauth");

    await registerProjectJiraWebhook("link_1");

    expect(db.projectJiraLink.update).toHaveBeenCalledWith({
      where: { id: "link_1" },
      data: {
        webhookRegistrationId: "1000",
        webhookExpiresAt: expect.any(Date),
      },
    });
  });

  it.each([
    ["with an API token", "api_token", "https://feedback.example.com"],
    ["on an address Jira cannot reach", "oauth", "http://localhost:3000"],
  ])("asks Jira for nothing %s", async (_, connectionMethod, address) => {
    vi.stubEnv("BETTER_AUTH_URL", address);
    seedLink(connectionMethod);

    await registerProjectJiraWebhook("link_1");

    expect(site.requests).toHaveLength(0);
    expect(db.projectJiraLink.update).not.toHaveBeenCalled();
  });
});

describe("getJiraWebhookUrl", () => {
  it("reads an empty override as unset", () => {
    expect(getJiraWebhookUrl("abc")).toBe(
      "https://feedback.example.com/api/webhooks/jira/abc",
    );
  });
});
