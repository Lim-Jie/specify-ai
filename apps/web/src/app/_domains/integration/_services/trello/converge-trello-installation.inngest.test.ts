import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeTrello, FAKE_API_KEY, FAKE_TOKEN } from "./_fake-trello";

type Link = {
  id: string;
  feedbackId: string;
  cardId: string;
  listId: string;
  archived: boolean;
  mirroredStatus: string | null;
};
type LinkQuery = { where: Partial<Pick<Link, "id" | "feedbackId">> };

let trello: ReturnType<typeof createFakeTrello>;
let links: Link[];
let installation: object;

/** A link as the jobs read it: its Feedback was Resolved while Trello was away. */
function findLink({ where }: LinkQuery) {
  const link = links.find(
    ({ id, feedbackId }) => id === where.id || feedbackId === where.feedbackId,
  );
  const [todo, , done] = trello.boards[0]!.lists;
  return Promise.resolve(
    link && {
      ...link,
      feedback: { status: "resolved" },
      projectTrelloLink: {
        newListId: todo!.id,
        inProgressListId: null,
        resolvedListId: done!.id,
        trelloInstallation: { organizationId: "org_1" },
      },
    },
  );
}

vi.mock("@workspace/db", () => ({
  prisma: {
    trelloInstallation: { findUnique: () => Promise.resolve(installation) },
    feedbackTrelloIssueLink: {
      findMany: ({ where }: { where: { mirroredStatus?: object } }) =>
        Promise.resolve(
          links
            .filter((link) => !where.mirroredStatus || link.mirroredStatus)
            .map((link) => ({ ...link, feedback: { status: "resolved" } })),
        ),
      findFirst: findLink,
      findUniqueOrThrow: findLink,
      update: ({ where, data }: LinkQuery & { data: Partial<Link> }) =>
        Promise.resolve(
          Object.assign(links.find(({ id }) => id === where.id)!, data),
        ),
    },
  },
}));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { encryptToken } = await import("./token-crypto");
const { convergeTrelloInstallation } =
  await import("./converge-trello-installation.inngest");

const run = () =>
  (convergeTrelloInstallation as unknown as (context: object) => unknown)({
    event: { data: { installationId: "installation_1" } },
    step: { run: (_id: string, work: () => unknown) => work() },
  });

/** A card in To do, with what its link last mirrored. */
function addCard(mirroredStatus: string | null) {
  const listId = trello.boards[0]!.lists[0]!.id;
  const card = trello.addCard(listId);
  const number = links.length + 1;
  links.push({
    id: `link_${number}`,
    feedbackId: `feedback_${number}`,
    cardId: card.id,
    listId,
    archived: false,
    mirroredStatus,
  });
}

const readLists = () =>
  trello.cards.map(
    ({ idList }) =>
      trello.boards[0]!.lists.find(({ id }) => id === idList)?.name,
  );

beforeEach(() => {
  vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", "b".repeat(64));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  trello = createFakeTrello();
  vi.stubGlobal("fetch", trello.fetch);
  links = [];
  installation = {
    connectionMethod: "api_key",
    apiKey: encryptToken(FAKE_API_KEY),
    accessToken: encryptToken(FAKE_TOKEN),
    tokenExpiresAt: null,
  };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("convergeTrelloInstallation", () => {
  it("moves only the cards whose Status changed while Trello was away", async () => {
    addCard("approved");
    addCard("resolved");
    addCard(null);

    await expect(run()).resolves.toEqual({ pending: 1, failed: 0 });

    expect(readLists()).toEqual(["Done", "To do", "To do"]);
    expect(links[0]).toMatchObject({
      listId: trello.cards[0]!.idList,
      mirroredStatus: "resolved",
    });
  });

  it("goes on after a card that failed", async () => {
    addCard("approved");
    addCard("approved");
    let isFirst = true;
    vi.stubGlobal("fetch", (...request: Parameters<typeof trello.fetch>) => {
      if (!isFirst) return trello.fetch(...request);
      isFirst = false;
      return Promise.resolve(new Response("overloaded", { status: 503 }));
    });

    await expect(run()).resolves.toEqual({ pending: 2, failed: 1 });

    expect(readLists()).toEqual(["To do", "Done"]);
  });
});
