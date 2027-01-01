import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
const link = {
  id: "link_1",
  feedbackId: "feedback_1",
  issueStateId: "state_done",
  issueStateType: "completed",
  mirroredStatus: null as string | null,
  feedback: { status: "resolved" },
};

vi.mock("@workspace/db", () => ({
  prisma: {
    feedback: {
      findUnique: () =>
        Promise.resolve({
          id: "feedback_1",
          linearIssueLink: { id: "link_1" },
        }),
    },
    feedbackLinearIssueLink: {
      findFirst: () => Promise.resolve(link),
      findUniqueOrThrow: () => Promise.resolve(link),
      update,
    },
  },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { createLinearIssue } = await import("./create-linear-issue.inngest");

const run = () =>
  (createLinearIssue as unknown as (context: object) => Promise<unknown>)({
    event: { name: "feedback/created", data: { feedbackId: "feedback_1" } },
  });

beforeEach(() => update.mockReset());

describe("createLinearIssue for a Feedback that has its issue", () => {
  it("brings a link left pending in step", async () => {
    link.mirroredStatus = null;

    await expect(run()).resolves.toEqual({
      skipped: "linear_issue_already_exists",
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: "link_1" },
      data: {
        issueStateId: "state_done",
        issueStateType: "completed",
        mirroredStatus: "resolved",
      },
    });
  });

  it("leaves a link in step alone", async () => {
    link.mirroredStatus = "resolved";

    await run();

    expect(update).not.toHaveBeenCalled();
  });
});
