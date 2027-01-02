import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeJiraBasicAuthorization,
  jiraSiteTestDouble,
} from "../../_helpers/jira/jira-site-test-double";
import type { MirroredIssueLink } from "../update-status";

const db = {
  jiraInstallation: { findUnique: vi.fn() },
  feedbackJiraIssueLink: { findUniqueOrThrow: vi.fn() },
};

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({ inngest: { send: vi.fn() } }));

const { encryptToken } = await import("./token-crypto");
const { jiraTrackerAdapter } = await import("./_jira-tracker-adapter");

const link: MirroredIssueLink<"jira"> = {
  tracker: "jira",
  id: "link_1",
  feedbackId: "feedback_1",
  feedbackStatus: "resolved",
  mirroredStatus: "approved",
  issueState: { issueStatusCategory: "new" },
};

let site: ReturnType<typeof jiraSiteTestDouble>;

beforeEach(() => {
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  site = jiraSiteTestDouble();
  site.accept(fakeJiraBasicAuthorization("bot@acme.test", "api-token"));
  vi.stubGlobal("fetch", site.fetch);
  const installation = {
    id: "installation_1",
    organizationId: "org_1",
    cloudId: site.cloudId,
    siteUrl: "https://acme.atlassian.net",
    connectionMethod: "api_token",
    accountEmail: "bot@acme.test",
    accessToken: encryptToken("api-token"),
    healthState: "connected",
  };
  db.jiraInstallation.findUnique.mockResolvedValue(installation);
  db.feedbackJiraIssueLink.findUniqueOrThrow.mockResolvedValue({
    issueId: "1",
    issueKey: "PAY-1",
    projectJiraLink: {
      jiraProjectId: "10001",
      jiraInstallation: installation,
    },
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.each([
  ["reading", () => jiraTrackerAdapter().readIssue(link)],
  ["writing", () => jiraTrackerAdapter().writeStatus(link, "resolved")],
])("%s an issue Jira does not find", (_, ask) => {
  it("is told missing in a Jira project in sight", async () => {
    await expect(ask()).resolves.toBe("missing");
  });

  it("is not told missing while the account cannot see the Jira project", async () => {
    site.addIssue({ id: "1" });
    site.hideProject("10001");

    await expect(ask()).rejects.toThrow("out of sight");
  });
});
