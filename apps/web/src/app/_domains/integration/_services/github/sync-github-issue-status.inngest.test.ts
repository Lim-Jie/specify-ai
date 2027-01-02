import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type RepoFilter = {
  repoId?: number;
  repoFullName?: string | { not: string };
  gitHubInstallation?: { installationId: number };
};

const repo = {
  repoId: 501,
  repoOwner: "acme",
  repoName: "site",
  repoFullName: "acme/site",
  gitHubInstallation: { installationId: 42 },
};
const feedback = { status: "new" };
const sent: { data: object }[] = [];

function isLinkedRepo({ repoId, repoFullName, ...rest }: RepoFilter) {
  const name =
    typeof repoFullName === "object"
      ? repoFullName.not !== repo.repoFullName
      : (repoFullName ?? repo.repoFullName) === repo.repoFullName;
  const installationId = rest.gitHubInstallation?.installationId ?? 42;
  return name && (repoId ?? 501) === repo.repoId && installationId === 42;
}

const link = {
  id: "link_1",
  feedbackId: "feedback_1",
  issueNumber: 1,
  issueState: "open",
  mirroredStatus: "new",
  projectGitHubLink: repo,
};
const db = {
  rateLimit: { create: () => Promise.resolve({}) },
  projectGitHubLink: {
    updateMany: ({ where, data }: { where: RepoFilter; data: object }) => {
      if (isLinkedRepo(where)) Object.assign(repo, data);
      return Promise.resolve({});
    },
  },
  feedbackIssueLink: {
    findFirst: ({ where }: { where: { projectGitHubLink: RepoFilter } }) =>
      Promise.resolve(
        isLinkedRepo(where.projectGitHubLink) ? { ...link, feedback } : null,
      ),
    findUniqueOrThrow: () => Promise.resolve(link),
    update: () => Promise.resolve({}),
  },
  feedback: {
    findMany: () => Promise.resolve([{ id: "feedback_1", ...feedback }]),
    updateManyAndReturn: ({ data }: { data: object }) => {
      Object.assign(feedback, data);
      return Promise.resolve([{ id: "feedback_1" }]);
    },
  },
  feedbackStatusChange: { createManyAndReturn: () => Promise.resolve([]) },
  $transaction: (run: (tx: unknown) => unknown) => run(db),
};

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@octokit/core", () => ({
  Octokit: class {
    request = () => Promise.resolve({ data: { state: "closed" } });
  },
}));
vi.mock("@/server/inngest", () => ({
  inngest: {
    send: (events: { data: object } | { data: object }[]) => {
      sent.push(...[events].flat());
      return Promise.resolve();
    },
    createFunction: (_config: unknown, handler: unknown) => handler,
  },
}));

const { handleGitHubWebhook } = await import("./handle-github-webhook");
const { syncGitHubIssueStatus } =
  await import("./sync-github-issue-status.inngest");

const run = (event: unknown) =>
  (syncGitHubIssueStatus as unknown as (context: object) => Promise<unknown>)({
    event,
    step: {
      run: (_id: string, work: () => unknown) => work(),
      sendEvent: () => Promise.resolve(),
    },
  });

async function closeIssue(repository: object, installationId = 42) {
  await handleGitHubWebhook({
    event: "issues",
    deliveryId: "delivery_1",
    payload: {
      action: "closed",
      issue: { number: 1, state: "closed" },
      repository,
      installation: { id: installationId },
    },
  });
  await run(sent[0]);
}

beforeEach(() => {
  vi.stubEnv("GITHUB_APP_ID", "7");
  vi.stubEnv("GITHUB_PRIVATE_KEY", "key");
  Object.assign(repo, { repoName: "site", repoFullName: "acme/site" });
  feedback.status = "new";
  sent.length = 0;
});
afterEach(() => vi.unstubAllEnvs());

describe("an issue closed on GitHub", () => {
  it("resolves the Feedback after the repository was renamed, and takes the new name", async () => {
    await closeIssue({ id: 501, full_name: "acme/website" });

    expect(feedback.status).toBe("resolved");
    expect(repo).toMatchObject({
      repoOwner: "acme",
      repoName: "website",
      repoFullName: "acme/website",
    });
  });

  it("neither changes nor names a repository for a delivery of another Installation", async () => {
    await closeIssue({ id: 501, full_name: "other/private" }, 43);

    expect(feedback.status).toBe("new");
    expect(repo.repoFullName).toBe("acme/site");
  });

  it("finds the repository by name for an event sent before the id was carried", async () => {
    await run({
      data: {
        action: "closed",
        issueNumber: 1,
        issueState: "closed",
        repoFullName: "acme/site",
      },
    });

    expect(feedback.status).toBe("resolved");
  });
});
