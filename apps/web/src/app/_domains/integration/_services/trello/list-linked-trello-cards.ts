import {
  listBoardCards,
  TRELLO_CARD_PAGE_SIZE,
  type TrelloAccess,
} from "./trello-client";

// Trello allows 5,000 open cards on a board.
const MAX_CARD_PAGES = 5;

type BoardCard = Awaited<ReturnType<typeof listBoardCards>>[number];

/**
 * The cards of `cardIds` that are on the Trello board, by id. Trello returns
 * the newest 1,000 at most, so a bigger board is read page by page until every
 * card is found. The caller confirms a card that is not.
 */
export async function listLinkedTrelloCards(
  access: TrelloAccess,
  { boardId, cardIds }: { boardId: string; cardIds: ReadonlySet<string> },
) {
  const found = new Map<string, BoardCard>();
  let before: string | undefined;

  for (let page = 0; page < MAX_CARD_PAGES; page++) {
    const cards = await listBoardCards(access, boardId, { before });
    for (const card of cards) {
      if (cardIds.has(card.id)) found.set(card.id, card);
    }
    if (cards.length < TRELLO_CARD_PAGE_SIZE || found.size === cardIds.size) {
      break;
    }
    before = cards.map((card) => card.id).sort()[0];
  }

  return found;
}

export type ListLinkedTrelloCardsOutput = Awaited<
  ReturnType<typeof listLinkedTrelloCards>
>;
