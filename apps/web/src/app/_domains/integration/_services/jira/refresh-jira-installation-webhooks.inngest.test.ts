import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jiraSiteTestDouble } from "../../_helpers/jira/jira-site-test-double";
import { encryptToken } from "./token-crypto";

const { db, send } = vi.hoisted(() => ({
  db: {
    jiraInstallation: { findUnique: vi.fn(), updateMany: vi.fn() },
    projectJiraLink: { findUnique: vi.fn(), update: vi.fn() },
  },
  send: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({
  inngest: {
    send,
    createFunction: (_config: unknown, handler: unknown) => handler,
  },
}));

const { refreshJiraInstallationWebhooks } =
  await import("./refresh-jira-installation-webhooks.inngest");

const AUTHORIZATION = "Bearer oauth-token";

let site: ReturnType<typeof jiraSiteTestDouble>;

const run = () =>
  (refreshJiraInstallationWebhooks as unknown as (context: object) => unknown)({
    event: { data: { installationId: "installation_1" } },
  });

const readCalls = () =>
  site.requests.map(({ method, path }) => `${method} ${path.split("/3/")[1]}`);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("JIRA_WEBHOOK_BASE_URL", "");
  vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");
  site = jiraSiteTestDouble();
  site.accept(AUTHORIZATION, { scopes: ["manage:jira-webhook"] });
  vi.stubGlobal("fetch", site.fetch);

  db.jiraInstallation.updateMany.mockResolvedValue({ count: 1 });
  const installation = {
    id: "installation_1",
    cloudId: site.cloudId,
    organizationId: "org_1",
    healthState: "connected",
    connectionMethod: "oauth",
    webhookToken: "webhook-token",
    accessToken: encryptToken("oauth-token"),
    tokenExpiresAt: new Date(Date.now() + 3_600_000),
  };
  const unregistered = {
    id: "link_2",
    webhookRegistrationId: null,
    linkHealthIssue: null,
  };
  db.jiraInstallation.findUnique.mockResolvedValue({
    ...installation,
    projectLinks: [
      { id: "link_1", webhookRegistrationId: "7", linkHealthIssue: null },
      unregistered,
    ],
  });
  db.projectJiraLink.findUnique.mockResolvedValue({
    ...unregistered,
    jiraProjectId: "10001",
    jiraInstallation: installation,
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("refreshJiraInstallationWebhooks", () => {
  it("renews what is registered and registers what is not", async () => {
    await expect(run()).resolves.toEqual({ refreshed: 2, failed: 0 });

    expect(readCalls()).toEqual(["PUT webhook/refresh", "POST webhook"]);
    expect(db.projectJiraLink.update).toHaveBeenLastCalledWith({
      where: { id: "link_2" },
      data: {
        webhookRegistrationId: "1000",
        webhookExpiresAt: expect.any(Date),
      },
    });
  });

  it("asks for nothing where Jira cannot deliver", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

    await expect(run()).resolves.toEqual({
      skipped: "no_webhooks_for_connection",
    });
    expect(site.requests).toHaveLength(0);
  });

  it("records a refused grant before it is announced", async () => {
    site.refuse(AUTHORIZATION);

    await expect(run()).resolves.toEqual({ refreshed: 0, revoked: true });

    expect(db.jiraInstallation.updateMany).toHaveBeenCalledWith({
      where: { id: "installation_1", accessToken: expect.any(String) },
      data: { healthState: "reconnect_required" },
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("leaves a connection made again during the refusal alone", async () => {
    vi.stubGlobal("fetch", () => {
      db.jiraInstallation.findUnique.mockResolvedValue({
        accessToken: encryptToken("token-granted-since"),
      });
      return Promise.resolve(new Response("{}", { status: 401 }));
    });

    await expect(run()).rejects.toThrow("401");

    expect(db.jiraInstallation.updateMany).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});
