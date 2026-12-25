// The Status mapping of ADR 0024. Trello has no status primitive, so the lists
// the User mapped on the Project link are the only thing a Status converges to.

import type { FeedbackStatus } from "@/app/_domains/feedback";
import { toTrackerStatus } from "../tracker-status";

export type TrelloListMapping = {
  newListId: string;
  inProgressListId: string | null;
  resolvedListId: string;
};

// The fields of a card update. An absent field is left as it is on Trello.
export type TrelloCardWrites = {
  listId?: string;
  closed: boolean;
  dueComplete?: boolean;
};

export function resolveTrelloCardWrites(
  status: FeedbackStatus,
  mapping: TrelloListMapping,
): TrelloCardWrites {
  switch (toTrackerStatus(status)) {
    case "new":
      return { listId: mapping.newListId, closed: false, dueComplete: false };
    case "in_progress":
      return {
        listId: mapping.inProgressListId ?? undefined,
        closed: false,
        dueComplete: false,
      };
    case "resolved":
      return {
        listId: mapping.resolvedListId,
        closed: false,
        dueComplete: true,
      };
    // Rejected or Archived: the list the card was archived from is what inbound
    // sync reads, so it stays put.
    case "closed":
      return { closed: true };
  }
}

// The card position an Issue link records at its last convergence: the list
// it sits in and whether it is archived. Only the card itself knows the list it
// was archived from, so inbound reads it back from Trello.
export type TrelloCardState = { listId: string; archived: boolean };

// One position may mirror several Statuses (ADR-0025). The complete mark is
// never read: the list is the only inbound signal.
export function isTrelloCardMirroring(
  card: TrelloCardState,
  status: FeedbackStatus,
  mapping: TrelloListMapping,
): boolean {
  const trackerStatus = toTrackerStatus(status);
  if (card.archived) {
    // Archiving a resolved card tidies the board, so it still mirrors resolved.
    return (
      trackerStatus === "closed" ||
      (trackerStatus === "resolved" && card.listId === mapping.resolvedListId)
    );
  }
  if (trackerStatus === "closed") return false;

  // An unmapped list ("QA", "Blocked") says nothing, so it contradicts no open
  // Status.
  const listStatus = mappedListStatus(card.listId, mapping);
  return !listStatus || listStatus === trackerStatus;
}

// Null when the position names no Status: an unmapped list, or a card
// archived from the resolved list.
export function feedbackStatusFromTrelloCard(
  card: TrelloCardState,
  mapping: TrelloListMapping,
): FeedbackStatus | null {
  return card.archived
    ? archivedCardStatus(card.listId, mapping)
    : mappedListStatus(card.listId, mapping);
}

/**
 * Whether a change of Status leaves the card where it is, a position that then
 * counts as converged (ADR-0024). `from` is null for a card that never
 * converged.
 */
export function leavesTrelloCardInPlace({
  card,
  from,
  to,
  mapping,
}: {
  card: TrelloCardState;
  from: FeedbackStatus | null;
  to: FeedbackStatus;
  mapping: TrelloListMapping;
}): boolean {
  // An archived card is still brought back to the board.
  if (to === "in_progress" && !mapping.inProgressListId) return !card.archived;

  // Trello shows New and Approved alike, so approving must not pull a card out
  // of the list the team moved it to. Setting the same Status again still does.
  return (
    from !== null &&
    from !== to &&
    toTrackerStatus(from) === toTrackerStatus(to) &&
    isTrelloCardMirroring(card, to, mapping)
  );
}

// Trello teams archive finished cards to tidy the board, so archiving from the
// resolved list keeps the Feedback resolved.
function archivedCardStatus(
  listId: string,
  mapping: TrelloListMapping,
): FeedbackStatus | null {
  return listId === mapping.resolvedListId ? null : "closed";
}

function mappedListStatus(
  listId: string,
  mapping: TrelloListMapping,
): FeedbackStatus | null {
  if (listId === mapping.newListId) return "new";
  if (listId === mapping.inProgressListId) return "in_progress";
  if (listId === mapping.resolvedListId) return "resolved";
  return null;
}
