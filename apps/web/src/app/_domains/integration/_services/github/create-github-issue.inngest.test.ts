import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type IssueLink = { issueState: string; mirroredStatus: string | null };

/** GitHub with its Issues, and what it does once around a creation. */
const gitHub = vi.hoisted(() => ({
  issues: [] as { number: number; state: string }[],
  failNextUpdate: false,
  onIssueCreated: () => {},
}));

const feedback = { status: "new" };
let link: IssueLink | null = null;

const projectGitHubLink = {
  id: "github_link_1",
  repoOwner: "acme",
  repoName: "site",
  autoCreateIssues: true,
  defaultLabels: [],
  gitHubInstallation: { installationId: 42 },
};
const showLink = () =>
  Promise.resolve(
    link && {
      id: "link_1",
      feedbackId: "feedback_1",
      issueNumber: 1,
      ...link,
      feedback: { ...feedback },
      projectGitHubLink,
    },
  );

vi.mock("@workspace/db", () => ({
  prisma: {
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
          issueLink: link && { id: "link_1" },
          project: { ticketPrefix: "SITE", gitHubLink: projectGitHubLink },
        }),
    },
    feedbackIssueLink: {
      create: ({ data }: { data: IssueLink }) => {
        link = data;
        return Promise.resolve(link);
      },
      update: ({ data }: { data: Partial<IssueLink> }) => {
        link = { issueState: "open", mirroredStatus: null, ...link, ...data };
        return Promise.resolve(link);
      },
      findFirst: () => showLink(),
      findUniqueOrThrow: () => showLink(),
    },
  },
}));
vi.mock("@octokit/core", () => ({
  Octokit: class {
    request(route: string, { state = "open" }: { state?: string }) {
      if (route.startsWith("POST")) {
        gitHub.issues.push({ number: gitHub.issues.length + 1, state });
        gitHub.onIssueCreated();
      } else if (gitHub.failNextUpdate) {
        gitHub.failNextUpdate = false;
        return Promise.reject(new Error("GitHub answered 502"));
      } else {
        gitHub.issues[0]!.state = state;
      }
      return Promise.resolve({ data: gitHub.issues[0] });
    }
  },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { createGitHubIssue } = await import("./create-github-issue.inngest");

const run = () =>
  (createGitHubIssue as unknown as (context: object) => Promise<unknown>)({
    event: {
      name: "feedback/integration-issue-requested",
      data: { feedbackId: "feedback_1", target: "github" },
    },
  });

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "secret");
  vi.stubEnv("BETTER_AUTH_URL", "https://app.test");
  vi.stubEnv("GITHUB_APP_ID", "7");
  vi.stubEnv("GITHUB_PRIVATE_KEY", "key");
  feedback.status = "new";
  link = null;
  Object.assign(gitHub, {
    issues: [],
    failNextUpdate: false,
    onIssueCreated: () => {},
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("createGitHubIssue", () => {
  it("closes the Issue of a Resolved Feedback on the retry when the first try to close it failed", async () => {
    feedback.status = "resolved";
    gitHub.failNextUpdate = true;

    await expect(run()).rejects.toThrow("502");
    await expect(run()).resolves.toEqual({
      skipped: "github_issue_already_exists",
    });

    expect(gitHub.issues).toEqual([{ number: 1, state: "closed" }]);
    expect(link).toMatchObject({
      issueState: "closed",
      mirroredStatus: "resolved",
    });
  });

  it("follows a Status set while the Issue was being made", async () => {
    gitHub.onIssueCreated = () => {
      feedback.status = "resolved";
    };

    await run();

    expect(gitHub.issues).toEqual([{ number: 1, state: "closed" }]);
  });
});
