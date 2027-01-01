import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeJiraBasicAuthorization,
  jiraSiteTestDouble,
} from "../../_helpers/jira/jira-site-test-double";

type IssueLink = {
  issueId: string;
  issueKey: string;
  issueStatusCategory: string;
  mirroredStatus: string | null;
};

const feedback = { status: "new" };
let link: IssueLink | null = null;
let installation: object;

const showLink = () =>
  Promise.resolve(
    link && {
      id: "link_1",
      feedbackId: "feedback_1",
      ...link,
      feedback: { ...feedback },
      projectJiraLink: {
        jiraProjectId: "10001",
        jiraInstallation: installation,
      },
    },
  );
const updateProjectLink = vi.fn();

vi.mock("@workspace/db", () => ({
  prisma: {
    jiraInstallation: { findUnique: () => Promise.resolve(installation) },
    projectJiraLink: { update: updateProjectLink },
    feedback: {
      findUnique: () =>
        Promise.resolve({
          ...feedback,
          id: "feedback_1",
          projectId: "project_1",
          comment: "The button is broken",
          pageUrl: "https://acme.test/",
          ticketNumber: 1,
          reviewer: { name: "Reviewer" },
          transcript: null,
          jiraIssueLink: link && { id: "link_1" },
          project: {
            ticketPrefix: "SITE",
            jiraLink: {
              id: "jira_link_1",
              jiraProjectId: "10001",
              issueTypeId: "10010",
              autoCreateIssues: true,
              defaultLabels: [],
              jiraInstallation: installation,
            },
          },
        }),
    },
    feedbackJiraIssueLink: {
      create: ({ data }: { data: IssueLink }) => {
        link = data;
        return Promise.resolve(link);
      },
      update: ({ data }: { data: Partial<IssueLink> }) => {
        if (link) Object.assign(link, data);
        return Promise.resolve(link);
      },
      findFirst: () => showLink(),
      findUniqueOrThrow: () => showLink(),
    },
  },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { encryptToken } = await import("./token-crypto");
const { createJiraIssue } = await import("./create-jira-issue.inngest");

let site: ReturnType<typeof jiraSiteTestDouble>;

/** One run of the job with its retries: a step that answered is not run again. */
function startRun() {
  const answers = new Map<string, unknown>();
  const step = {
    async run(id: string, work: () => unknown) {
      if (!answers.has(id)) answers.set(id, await work());
      return answers.get(id);
    },
  };
  return () =>
    (createJiraIssue as unknown as (context: object) => Promise<unknown>)({
      event: {
        name: "feedback/integration-issue-requested",
        data: { feedbackId: "feedback_1", target: "jira" },
      },
      step,
    });
}

/** Jira is overloaded for the first request that matches. */
function failOnce(isMatch: (path: string, method: string) => boolean) {
  let hasFailed = false;
  vi.stubGlobal("fetch", (input: string | URL, init?: RequestInit) => {
    if (!hasFailed && isMatch(String(input), init?.method ?? "GET")) {
      hasFailed = true;
      return Promise.resolve(new Response("{}", { status: 503 }));
    }
    return site.fetch(input, init);
  });
}

beforeEach(() => {
  vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("BETTER_AUTH_SECRET", "secret");
  vi.stubEnv("BETTER_AUTH_URL", "https://app.test");
  site = jiraSiteTestDouble();
  site.accept(fakeJiraBasicAuthorization("bot@acme.test", "api-token"));
  vi.stubGlobal("fetch", site.fetch);
  installation = {
    id: "installation_1",
    organizationId: "org_1",
    cloudId: site.cloudId,
    siteUrl: "https://acme.atlassian.net",
    connectionMethod: "api_token",
    accountEmail: "bot@acme.test",
    accessToken: encryptToken("api-token"),
    healthState: "connected",
  };
  feedback.status = "new";
  link = null;
  updateProjectLink.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createJiraIssue", () => {
  it("makes one issue when Jira fails to answer right after the creation", async () => {
    failOnce((path) => path.includes("?fields=status"));
    const run = startRun();

    await expect(run()).rejects.toThrow("503");
    await expect(run()).resolves.toMatchObject({ issueKey: "PAY-1" });

    expect(site.listIssues()).toHaveLength(1);
    expect(link).toMatchObject({
      issueKey: "PAY-1",
      issueStatusCategory: "new",
      mirroredStatus: "new",
    });
  });

  it("moves the issue of a Resolved Feedback on the retry when the first try failed", async () => {
    feedback.status = "resolved";
    failOnce(
      (path, method) => path.includes("/transitions") && method === "GET",
    );
    const run = startRun();

    await expect(run()).rejects.toThrow("503");
    await run();

    expect(site.listIssues()).toEqual([
      expect.objectContaining({ key: "PAY-1", status: "Done" }),
    ]);
    expect(link).toMatchObject({ mirroredStatus: "resolved" });
  });

  it("marks the link when Jira refuses what it is configured with", async () => {
    site.hideProject("10001");

    await expect(startRun()()).resolves.toEqual({
      skipped: "jira_configuration_rejected",
      reason: "stale_issue_type",
    });
    expect(updateProjectLink).toHaveBeenCalledWith({
      where: { id: "jira_link_1" },
      data: { linkHealthIssue: "stale_issue_type" },
    });
  });
});
