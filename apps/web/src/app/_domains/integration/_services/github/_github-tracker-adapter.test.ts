import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MirroredIssueLink } from "../update-status";

class GitHubError extends Error {
  constructor(readonly status: number) {
    super(`GitHub answered ${status}`);
  }
}

/** What GitHub answers for the repository, and for its Issue. */
const gitHub = vi.hoisted(() => ({
  repo: { status: 200, has_issues: true },
  issueStatus: 200,
}));

vi.mock("@workspace/db", () => ({
  prisma: {
    feedbackIssueLink: {
      findUniqueOrThrow: () =>
        Promise.resolve({
          issueNumber: 7,
          projectGitHubLink: {
            repoOwner: "acme",
            repoName: "site",
            gitHubInstallation: { installationId: 42 },
          },
        }),
    },
  },
}));
vi.mock("@octokit/core", () => ({
  Octokit: class {
    request(route: string) {
      const isIssue = route.includes("/issues/");
      const status = isIssue ? gitHub.issueStatus : gitHub.repo.status;
      if (status !== 200) return Promise.reject(new GitHubError(status));
      return Promise.resolve({
        data: isIssue ? { state: "open" } : gitHub.repo,
      });
    }
  },
}));

const { gitHubTrackerAdapter } = await import("./_github-tracker-adapter");

const link: MirroredIssueLink<"github"> = {
  tracker: "github",
  id: "link_1",
  feedbackId: "feedback_1",
  feedbackStatus: "resolved",
  mirroredStatus: "new",
  issueState: { issueState: "open" },
};

beforeEach(() => {
  vi.stubEnv("GITHUB_APP_ID", "7");
  vi.stubEnv("GITHUB_PRIVATE_KEY", "key");
  gitHub.repo = { status: 200, has_issues: true };
});
afterEach(() => vi.unstubAllEnvs());

describe.each([
  ["reading", () => gitHubTrackerAdapter().readIssue(link)],
  ["writing", () => gitHubTrackerAdapter().writeStatus(link, "resolved")],
])("%s an Issue GitHub does not find", (_, ask) => {
  it.each([404, 410])(
    "is told missing on a %i of a repository in sight",
    async (status) => {
      gitHub.issueStatus = status;

      await expect(ask()).resolves.toBe("missing");
    },
  );

  it("is not told missing while the App cannot read the repository", async () => {
    gitHub.issueStatus = 404;
    gitHub.repo.status = 404;

    await expect(ask()).rejects.toThrow("404");
  });

  it("is not told missing while the repository has its Issues switched off", async () => {
    gitHub.issueStatus = 410;
    gitHub.repo.has_issues = false;

    await expect(ask()).rejects.toThrow("410");
  });

  it("is not told missing when GitHub fails to say more", async () => {
    gitHub.issueStatus = 404;
    gitHub.repo.status = 502;

    await expect(ask()).rejects.toThrow("502");
  });
});
