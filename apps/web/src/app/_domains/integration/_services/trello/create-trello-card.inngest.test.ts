import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
let installation: object;
const link = {
  id: "link_1",
  feedbackId: "feedback_1",
  cardId: "card_1",
  listId: "list_new",
  archived: false,
  mirroredStatus: null as string | null,
  feedback: { status: "resolved" },
  projectTrelloLink: {
    newListId: "list_new",
    inProgressListId: null,
    resolvedListId: "list_resolved",
    trelloInstallation: { organizationId: "org_1" },
  },
};

vi.mock("@workspace/db", () => ({
  prisma: {
    trelloInstallation: { findUnique: () => Promise.resolve(installation) },
    feedback: {
      findUnique: () =>
        Promise.resolve({
          id: "feedback_1",
          trelloIssueLink: { id: "link_1" },
        }),
    },
    feedbackTrelloIssueLink: {
      findFirst: () => Promise.resolve(link),
      findUniqueOrThrow: () => Promise.resolve(link),
      update,
    },
  },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { encryptToken } = await import("./token-crypto");
const { createTrelloCard } = await import("./create-trello-card.inngest");

const run = () =>
  (createTrelloCard as unknown as (context: object) => Promise<unknown>)({
    event: {
      name: "trello/card.create-requested",
      data: { feedbackId: "feedback_1" },
    },
  });

beforeEach(() => {
  vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", "b".repeat(64));
  // Trello answers a move with the card where it now is.
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      Response.json({ id: "card_1", idList: "list_resolved", closed: false }),
    ),
  );
  installation = {
    connectionMethod: "api_key",
    apiKey: encryptToken("key"),
    accessToken: encryptToken("token"),
    tokenExpiresAt: null,
  };
  update.mockReset();
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createTrelloCard for a Feedback that has its card", () => {
  it("brings a link left pending in step", async () => {
    link.mirroredStatus = null;

    await expect(run()).resolves.toEqual({
      skipped: "trello_card_already_exists",
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: "link_1" },
      data: {
        listId: "list_resolved",
        archived: false,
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
