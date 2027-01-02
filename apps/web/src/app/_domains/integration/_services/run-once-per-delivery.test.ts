import { beforeEach, describe, expect, it, vi } from "vitest";

const seenKeys = new Set<string>();
const send = vi.fn();
const db = {
  rateLimit: {
    create: vi.fn(({ data }: { data: { key: string } }) => {
      if (seenKeys.has(data.key)) {
        return Promise.reject(
          Object.assign(new Error("Unique constraint failed"), {
            code: "P2002",
          }),
        );
      }
      seenKeys.add(data.key);
      return Promise.resolve(data);
    }),
    deleteMany: vi.fn(({ where }: { where: { key: string } }) => {
      seenKeys.delete(where.key);
      return Promise.resolve({ count: 1 });
    }),
  },
  linearInstallation: { findUnique: vi.fn() },
  projectTrelloLink: { findUnique: vi.fn() },
};

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));

const { handleGitHubWebhook } = await import("./github/handle-github-webhook");
const { handleLinearWebhook } = await import("./linear/handle-linear-webhook");
const { handleJiraWebhook } = await import("./jira/handle-jira-webhook");
const { handleTrelloWebhook } = await import("./trello/handle-trello-webhook");

const deliveries = {
  github: () =>
    handleGitHubWebhook({
      event: "issues",
      deliveryId: "delivery_1",
      payload: {
        action: "closed",
        issue: { number: 7, state: "closed" },
        repository: { full_name: "acme/site" },
      },
    }),
  linear: () =>
    handleLinearWebhook({
      deliveryId: "delivery_1",
      rawBody: "{}",
      payload: {
        action: "update",
        type: "Issue",
        organizationId: "linear_org_1",
        data: { id: "issue_1" },
      },
    }),
  jira: () =>
    handleJiraWebhook({
      installationId: "installation_1",
      deliveryId: "delivery_1",
      rawBody: "{}",
      payload: { webhookEvent: "jira:issue_updated", issue: { id: "10001" } },
    }),
  trello: () =>
    handleTrelloWebhook({
      linkId: "link_1",
      rawBody: "{}",
      payload: {
        action: {
          id: "action_1",
          type: "updateCard",
          data: { card: { id: "card_1" }, old: { idList: "list_1" } },
        },
        model: { id: "board_1" },
      },
    }),
};

beforeEach(() => {
  seenKeys.clear();
  send.mockReset();
  send.mockResolvedValue(undefined);
  db.linearInstallation.findUnique.mockResolvedValue({ id: "installation_1" });
  db.projectTrelloLink.findUnique.mockResolvedValue({
    id: "link_1",
    boardId: "board_1",
  });
});

describe("a delivery the job queue refused once", () => {
  it.each(Object.entries(deliveries))(
    "%s: is processed when the service sends it again",
    async (_, deliver) => {
      send.mockRejectedValueOnce(new Error("The job queue is away."));

      await expect(deliver()).rejects.toThrow("The job queue is away.");

      await expect(deliver()).resolves.toEqual({ status: "accepted" });
      expect(send).toHaveBeenCalledTimes(2);
    },
  );

  it.each(Object.entries(deliveries))(
    "%s: is not called a duplicate when the database failed",
    async (_, deliver) => {
      db.rateLimit.create.mockRejectedValueOnce(
        new Error("Can't reach database server"),
      );

      const outcome = await deliver().catch((error: unknown) => error);

      expect(outcome).not.toMatchObject({ status: "skipped" });
    },
  );
});
