import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeJiraBasicAuthorization,
  jiraSiteTestDouble,
} from "../../_helpers/jira/jira-site-test-double";
import { encryptToken } from "./token-crypto";

const { db } = vi.hoisted(() => ({
  db: {
    jiraInstallation: { findUnique: vi.fn() },
    feedbackJiraIssueLink: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({
  inngest: {
    send: vi.fn(),
    createFunction: (_config: unknown, handler: unknown) => handler,
  },
}));

const { convergePendingJiraIssues } =
  await import("./converge-pending-jira-issues.inngest");

const AUTHORIZATION = fakeJiraBasicAuthorization("bot@acme.com", "api-token");

type Link = { feedbackId: string; issueId: string; mirroredStatus: string };

let site: ReturnType<typeof jiraSiteTestDouble>;
let links: Link[];

const run = () =>
  (convergePendingJiraIssues as unknown as (context: object) => unknown)({
    event: { data: { installationId: "installation_1" } },
    step: { run: (_id: string, work: () => unknown) => work() },
  });

/** A comment that is Resolved here, on an issue that is still open in Jira. */
function addLink(issueId: string, mirroredStatus: string) {
  site.addIssue({ id: issueId });
  links.push({ feedbackId: `feedback_${issueId}`, issueId, mirroredStatus });
}

const readLink = (isMatch: (link: Link) => boolean) => {
  const link = links.find(isMatch);
  return Promise.resolve(
    link && {
      ...link,
      id: link.issueId,
      issueKey: `PAY-${link.issueId}`,
      issueStatusCategory: "new",
      feedback: { status: "resolved" },
      projectJiraLink: {
        jiraInstallation: {
          organizationId: "org_1",
          cloudId: site.cloudId,
          siteUrl: "https://acme.atlassian.net",
        },
      },
    },
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  site = jiraSiteTestDouble();
  site.accept(AUTHORIZATION);
  vi.stubGlobal("fetch", site.fetch);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  links = [];
  db.jiraInstallation.findUnique.mockResolvedValue({
    id: "installation_1",
    cloudId: site.cloudId,
    connectionMethod: "api_token",
    accountEmail: "bot@acme.com",
    accessToken: encryptToken("api-token"),
    healthState: "connected",
  });
  db.feedbackJiraIssueLink.findMany.mockImplementation(() =>
    Promise.resolve(
      links.map((link) => ({ ...link, feedback: { status: "resolved" } })),
    ),
  );
  db.feedbackJiraIssueLink.findFirst.mockImplementation(
    ({ where }: { where: { feedbackId: string } }) =>
      readLink(({ feedbackId }) => feedbackId === where.feedbackId),
  );
  db.feedbackJiraIssueLink.findUniqueOrThrow.mockImplementation(
    ({ where }: { where: { id: string } }) =>
      readLink(({ issueId }) => issueId === where.id),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const readStatuses = () => site.listIssues().map(({ status }) => status);

describe("convergePendingJiraIssues", () => {
  it("moves only the issues whose Status changed while Jira was away", async () => {
    addLink("1", "approved");
    addLink("2", "resolved");

    await expect(run()).resolves.toEqual({ pending: 1, failed: 0 });

    expect(readStatuses()).toEqual(["Done", "To Do"]);
    expect(db.feedbackJiraIssueLink.update).toHaveBeenCalledTimes(1);
    expect(db.feedbackJiraIssueLink.update).toHaveBeenCalledWith({
      where: { id: "1" },
      data: { issueStatusCategory: "done", mirroredStatus: "resolved" },
    });
  });

  it("leaves alone a link that never was in step", async () => {
    await run();

    expect(db.feedbackJiraIssueLink.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ mirroredStatus: { not: null } }),
      }),
    );
  });

  it("goes on after an issue that failed", async () => {
    addLink("1", "approved");
    addLink("2", "approved");
    db.feedbackJiraIssueLink.findUniqueOrThrow.mockRejectedValueOnce(
      new Error("The database is away."),
    );

    await expect(run()).resolves.toEqual({ pending: 2, failed: 1 });

    expect(readStatuses()).toEqual(["To Do", "Done"]);
  });
});
