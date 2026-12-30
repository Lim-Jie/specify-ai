import type { prisma } from "@workspace/db";
import { describe, expect, it, vi } from "vitest";
import { TrelloRequestError } from "./trello-request-error";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const updateCardDouble = vi.fn();
const getCardDouble = vi.fn();
const getBoardWithListsDouble = vi.fn();
vi.mock("@/app/_domains/integration/_services/trello/trello-client", () => ({
  getCard: getCardDouble,
  getBoardWithLists: getBoardWithListsDouble,
  updateCard: updateCardDouble,
}));
vi.mock("@/app/_domains/integration/_services/trello/token-access", () => ({
  withTrelloAccessToken: (
    _organizationId: string,
    run: (token: string) => unknown,
  ) => Promise.resolve(run("token")),
}));

const { trelloTrackerAdapter, trelloTrackerWriter } =
  await import("./_trello-tracker-adapter");

const db = {
  feedbackTrelloIssueLink: {
    findUniqueOrThrow: () =>
      Promise.resolve({
        cardId: "card_1",
        projectTrelloLink: {
          newListId: "list_new",
          inProgressListId: "list_doing",
          resolvedListId: "list_done",
          trelloInstallation: { organizationId: "organization_1" },
        },
      }),
  },
} as unknown as typeof prisma;

/** A card the team moved to a list of its own, "QA", that no Status is mapped to. */
function cardInQa(mirroredStatus: "new" | "in_progress") {
  return {
    tracker: "trello",
    id: "link_1",
    feedbackId: "feedback_1",
    feedbackStatus: "approved",
    mirroredStatus,
    issueState: { listId: "list_qa", archived: false },
  } as const;
}

describe("trelloTrackerWriter", () => {
  it("leaves the card where the team put it when a New Feedback is approved", async () => {
    await expect(
      trelloTrackerWriter(db).writeStatus(cardInQa("new"), "approved"),
    ).resolves.toBe("nothing_to_write");
    expect(updateCardDouble).not.toHaveBeenCalled();
  });

  it("brings the card back to the New list when started work is approved again", async () => {
    updateCardDouble.mockResolvedValue({ idList: "list_new", closed: false });

    await expect(
      trelloTrackerWriter(db).writeStatus(cardInQa("in_progress"), "approved"),
    ).resolves.toEqual({ state: { listId: "list_new", archived: false } });
    expect(updateCardDouble).toHaveBeenCalledWith("token", "card_1", {
      listId: "list_new",
      closed: false,
      dueComplete: false,
    });
  });
});

describe("trelloTrackerAdapter", () => {
  const adapter = trelloTrackerAdapter(
    {
      boardId: "board_1",
      organizationId: "organization_1",
      newListId: "list_new",
      inProgressListId: "list_doing",
      resolvedListId: "list_done",
    },
    db,
  );
  const refusal = new TrelloRequestError(
    401,
    "unauthorized card permission requested",
    "/cards/card_1",
  );

  it("lets go of a card moved to a board the member cannot open", async () => {
    getCardDouble.mockRejectedValue(refusal);
    getBoardWithListsDouble.mockResolvedValue({ id: "board_1" });

    await expect(adapter.readIssue(cardInQa("new"))).resolves.toBe("missing");
  });

  it("keeps the card while the linked board itself is out of reach", async () => {
    getCardDouble.mockRejectedValue(refusal);
    getBoardWithListsDouble.mockRejectedValue(refusal);

    await expect(adapter.readIssue(cardInQa("new"))).rejects.toBe(refusal);
  });
});
