import { describe, expect, it, vi } from "vitest";
import { isGitHubIssueStateMirroring } from "../_helpers/github/status-mapping";
import { inMemoryStatusConvergence } from "./_in-memory-status-convergence";
import { convergeTracker } from "./converge-tracker";
import { syncObservedIssueState } from "./sync-observed-issue-state";

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/inngest", () => ({ inngest: {} }));

type Adapter = Parameters<typeof syncObservedIssueState<"github">>[1];
type Step = Parameters<typeof syncObservedIssueState>[2];

const reference = {
  tracker: "github",
  repoFullName: "acme/site",
  issueNumber: 7,
} as const;

/** An approved Feedback whose Issue was just closed on GitHub, and its job. */
function seed() {
  const world = inMemoryStatusConvergence({ feedback_1: "approved" }, [
    {
      tracker: "github",
      id: "link_1",
      feedbackId: "feedback_1",
      mirroredStatus: "approved",
      issueState: { issueState: "open" },
      reference,
    },
  ]);
  const gitHub = { issueState: "closed" as "open" | "closed", isDown: false };
  const adapter: Adapter = {
    tracker: "github",
    readIssue: () =>
      Promise.resolve({ state: { issueState: gitHub.issueState } }),
    isMirroring: ({ issueState }, status) =>
      isGitHubIssueStateMirroring(issueState, status),
    getImpliedStatus: ({ issueState }) =>
      issueState === "closed" ? "resolved" : "in_progress",
    writeStatus({ issueState }, status) {
      if (isGitHubIssueStateMirroring(issueState.issueState, status)) {
        return Promise.resolve("nothing_to_write");
      }
      if (gitHub.isDown) return Promise.reject(new Error("GitHub is down."));
      gitHub.issueState = issueState.issueState === "open" ? "closed" : "open";
      return Promise.resolve({ state: { issueState: gitHub.issueState } });
    },
  };

  // Like Inngest: what a step answered is kept for the retries of its run.
  const queue = { isDown: false, sent: [] as unknown[] };
  const answers = new Map<string, unknown>();
  const step = {
    async run(id: string, work: () => unknown) {
      if (!answers.has(id)) answers.set(id, await work());
      return answers.get(id);
    },
    sendEvent(_id: string, events: unknown[]) {
      if (queue.isDown) return Promise.reject(new Error("The queue is down."));
      queue.sent.push(...events);
      return Promise.resolve();
    },
  } as unknown as Step;
  const sync = () =>
    syncObservedIssueState({ reference }, adapter, step, world);

  return { world, gitHub, adapter, queue, sync };
}

describe("syncObservedIssueState", () => {
  it("announces the Status change once the queue takes its event", async () => {
    const { world, queue, sync } = seed();
    queue.isDown = true;
    await expect(sync()).rejects.toThrow("The queue is down.");
    expect(world.statuses.get("feedback_1")).toBe("resolved");

    queue.isDown = false;
    await sync();

    expect(queue.sent).toEqual([
      expect.objectContaining({
        name: "feedback/status-changed",
        data: expect.objectContaining({
          feedbackId: "feedback_1",
          newStatus: "resolved",
          previousStatus: "approved",
          origin: "github",
        }),
      }),
    ]);
  });

  it("pushes the Status a User set while the Issue was read, until GitHub takes it", async () => {
    const { world, gitHub, adapter, queue, sync } = seed();
    adapter.readIssue = async () => {
      world.statuses.set("feedback_1", "in_progress");
      await convergeTracker({ feedbackId: "feedback_1" }, adapter, world);
      return { state: { issueState: "closed" } };
    };

    gitHub.isDown = true;
    await expect(sync()).rejects.toThrow("GitHub is down.");
    gitHub.isDown = false;
    await sync();

    expect(world.statuses.get("feedback_1")).toBe("in_progress");
    expect(gitHub.issueState).toBe("open");
    expect(world.links.get("link_1")).toMatchObject({
      mirroredStatus: "in_progress",
      issueState: { issueState: "open" },
    });
    expect(queue.sent).toEqual([]);
  });
});
