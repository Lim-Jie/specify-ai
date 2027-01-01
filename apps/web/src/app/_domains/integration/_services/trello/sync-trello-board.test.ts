import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeTrello, FAKE_API_KEY, FAKE_TOKEN } from "./_fake-trello";

type StoredCard = {
  id: string;
  cardId: string;
  listId: string;
  archived: boolean;
};

const ORGANIZATION_ID = "organization_1";
const LINK_ID = "link_1";

const updateLinks = vi.fn();
const updateCards = vi.fn();
const flagInstallation = vi.fn();
const prismaDouble = {
  projectTrelloLink: {
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
    updateMany: updateLinks,
  },
  feedbackTrelloIssueLink: { updateMany: updateCards },
  trelloInstallation: { findUnique: vi.fn(), updateMany: flagInstallation },
  $transaction: (writes: Promise<unknown>[]) => Promise.all(writes),
};
const inngestSend = vi.fn();

vi.mock("@workspace/db", () => ({ prisma: prismaDouble }));
vi.mock("@/server/inngest", () => ({ inngest: { send: inngestSend } }));

const { encryptToken } = await import("./token-crypto");
const { syncTrelloBoard } = await import("./sync-trello-board");

let trello: ReturnType<typeof createFakeTrello>;

function seed({
  cards,
  connectionMethod = "api_key",
  watchedSince = new Date(),
  webhookId = null,
  linkHealthIssue = null,
}: {
  cards: StoredCard[];
  connectionMethod?: string;
  watchedSince?: Date | null;
  webhookId?: string | null;
  linkHealthIssue?: string | null;
}) {
  const [board] = trello.boards;
  const link = {
    id: LINK_ID,
    boardId: board?.id,
    newListId: board?.lists[0]?.id,
    inProgressListId: null,
    resolvedListId: board?.lists[2]?.id,
    webhookId,
    watchedSince,
    linkHealthIssue,
    trelloInstallation: {
      organizationId: ORGANIZATION_ID,
      connectionMethod,
      healthState: "connected",
    },
    feedbackIssueLinks: cards,
  };
  prismaDouble.projectTrelloLink.findUnique.mockResolvedValue(link);
  prismaDouble.projectTrelloLink.findUniqueOrThrow.mockResolvedValue(link);
  prismaDouble.trelloInstallation.findUnique.mockResolvedValue({
    id: "installation_1",
    connectionMethod,
    apiKey: connectionMethod === "api_key" ? encryptToken(FAKE_API_KEY) : null,
    accessToken: encryptToken(
      connectionMethod === "api_key" ? FAKE_TOKEN : "fake-oauth-access-token",
    ),
    tokenExpiresAt: null,
  });
  flagInstallation.mockResolvedValue({ count: 1 });
}

/** A card on the board, and what Specify last recorded of it. */
function linkedCard(listId: string): StoredCard {
  const card = trello.addCard(listId);
  return {
    id: `issue_${card.id}`,
    cardId: card.id,
    listId: card.idList,
    archived: card.closed,
  };
}

const reportedCards = () =>
  inngestSend.mock.calls.flatMap(([events]) =>
    [events].flat().map((event: { data: { cardId?: string } }) => event.data),
  );

const list = (position: number) =>
  trello.boards[0]?.lists[position]?.id ?? "no_such_list";

beforeEach(() => {
  vi.clearAllMocks();
  trello = createFakeTrello();
  vi.stubGlobal("fetch", trello.fetch);
  vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", "c".repeat(64));
  vi.stubEnv("TRELLO_WEBHOOK_BASE_URL", "");
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("syncTrelloBoard", () => {
  it("reports the cards that moved or were archived, in one request", async () => {
    const [moved, archived, still] = [
      linkedCard(list(0)),
      linkedCard(list(0)),
      linkedCard(list(0)),
    ];
    seed({ cards: [moved, archived, still] });
    Object.assign(trello.cards[0]!, { idList: list(2) });
    Object.assign(trello.cards[1]!, { closed: true });

    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({ changed: 2 });

    expect(reportedCards()).toEqual([
      { projectTrelloLinkId: LINK_ID, cardId: moved.cardId },
      { projectTrelloLinkId: LINK_ID, cardId: archived.cardId },
    ]);
    expect(trello.requests).toEqual([
      `GET /1/boards/${trello.boards[0]?.id}/cards`,
    ]);
  });

  it("reports a deleted card, as its webhook would", async () => {
    const card = linkedCard(list(0));
    seed({ cards: [card] });
    trello.cards = [];

    await syncTrelloBoard(LINK_ID);

    expect(reportedCards()).toEqual([
      { projectTrelloLinkId: LINK_ID, cardId: card.cardId },
    ]);
  });

  it("says nothing when nothing moved", async () => {
    seed({ cards: [linkedCard(list(0))] });

    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({ changed: 0 });
    expect(inngestSend).not.toHaveBeenCalled();
    expect(updateLinks).not.toHaveBeenCalled();
  });

  it("takes the cards as they stand at the first look, and changes no Status", async () => {
    const card = linkedCard(list(0));
    seed({ cards: [card], watchedSince: null });
    Object.assign(trello.cards[0]!, { idList: list(2) });

    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({ recorded: 1 });

    expect(inngestSend).not.toHaveBeenCalled();
    expect(updateCards).toHaveBeenCalledWith({
      where: { id: card.id },
      data: { listId: list(2), archived: false },
    });
    expect(updateLinks).toHaveBeenCalledWith({
      where: { id: LINK_ID },
      data: { watchedSince: expect.any(Date) },
    });
  });

  it("finds an old card behind the newest thousand", async () => {
    const card = linkedCard(list(0));
    for (let index = 0; index < 1000; index++) trello.addCard(list(3));
    seed({ cards: [card] });

    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({ changed: 0 });
    expect(trello.requests).toHaveLength(2);
  });

  it("marks the link when the member lost the board, and keeps the connection", async () => {
    seed({ cards: [linkedCard(list(0))] });
    trello.boards[0]!.isReachable = false;

    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({
      skipped: "board_out_of_reach",
    });

    expect(prismaDouble.projectTrelloLink.update).toHaveBeenCalledWith({
      where: { id: LINK_ID },
      data: { linkHealthIssue: "board_unreachable" },
    });
    expect(flagInstallation).not.toHaveBeenCalled();
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("asks for a reconnection when the token was revoked", async () => {
    seed({ cards: [linkedCard(list(0))] });
    trello.tokens.clear();

    await expect(syncTrelloBoard(LINK_ID)).rejects.toThrow(
      "The Trello connection needs to be re-authorized.",
    );
    expect(flagInstallation).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { healthState: "reconnect_required" },
      }),
    );
  });

  it("registers the webhook an earlier grant took with it, where Trello can deliver", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://specify.example.com");
    seed({
      cards: [linkedCard(list(0))],
      connectionMethod: "oauth",
      watchedSince: null,
    });

    await syncTrelloBoard(LINK_ID);

    const [webhook] = trello.webhooks;
    expect(webhook?.callbackURL).toBe(
      `https://specify.example.com/api/webhooks/trello?link=${LINK_ID}`,
    );
    expect(updateLinks).toHaveBeenCalledWith({
      where: { id: LINK_ID },
      data: { webhookId: webhook?.id, watchedSince: null },
    });
  });

  it("keeps looking when Trello refuses the webhook, and tries again within the hour", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T10:30:00Z"));
    vi.stubEnv("BETTER_AUTH_URL", "https://specify.internal.example.com");
    trello.canReachCallback = false;
    const cards = [linkedCard(list(0))];
    seed({ cards, connectionMethod: "oauth" });
    Object.assign(trello.cards[0]!, { idList: list(2) });

    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({ changed: 1 });
    expect(trello.requests).not.toContain("POST /1/webhooks");

    vi.setSystemTime(new Date("2026-01-01T11:00:00Z"));
    await expect(syncTrelloBoard(LINK_ID)).resolves.toEqual({ changed: 1 });
    expect(trello.requests).toContain("POST /1/webhooks");
  });
});
