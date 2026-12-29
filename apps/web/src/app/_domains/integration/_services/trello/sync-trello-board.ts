import { inngest } from "@/server/inngest";
import { buildEvent, trelloWebhookCardEvent } from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import { listLinkedTrelloCards } from "./list-linked-trello-cards";
import { refreshTrelloLinkHealth } from "./refresh-trello-link-health";
import { registerMissingTrelloWebhook } from "./register-missing-trello-webhook";
import { withTrelloAccessToken } from "./token-access";
import { isOutOfReach } from "./trello-request-error";

// Each card that is not on the board costs one more request to confirm it.
const MAX_ABSENT_CARDS = 20;

/**
 * Compares the linked cards with the Trello board, in one request for a board
 * of up to 1,000 cards, and sends what a webhook would have sent for each card
 * that moved, was archived or is gone. The Status sync re-reads the card and
 * decides, so a card reported twice or by mistake changes nothing.
 */
export async function syncTrelloBoard(projectTrelloLinkId: string) {
  const link = await prisma.projectTrelloLink.findUnique({
    where: { id: projectTrelloLinkId },
    select: {
      id: true,
      boardId: true,
      webhookId: true,
      watchedSince: true,
      linkHealthIssue: true,
      trelloInstallation: {
        select: { organizationId: true, connectionMethod: true },
      },
      feedbackIssueLinks: {
        select: { id: true, cardId: true, listId: true, archived: true },
      },
    },
  });
  if (!link) return { skipped: "link_not_found" } as const;

  const { organizationId } = link.trelloInstallation;
  const cardIds = new Set(link.feedbackIssueLinks.map((card) => card.cardId));

  // Before the look, so nothing falls between the two.
  const webhookId = await registerMissingTrelloWebhook(link);

  let boardCards;
  try {
    boardCards = await withTrelloAccessToken(organizationId, (access) =>
      listLinkedTrelloCards(access, { boardId: link.boardId, cardIds }),
    );
  } catch (error) {
    if (!isOutOfReach(error)) throw error;
    if (link.linkHealthIssue !== "board_unreachable") {
      await refreshTrelloLinkHealth(link.id);
    }
    return { skipped: "board_out_of_reach" } as const;
  }

  const moved = link.feedbackIssueLinks.flatMap((issueLink) => {
    const card = boardCards.get(issueLink.cardId);
    return card &&
      (card.idList !== issueLink.listId || card.closed !== issueLink.archived)
      ? [{ issueLink, card }]
      : [];
  });

  // A card may have moved long before Specify began to look. The first look
  // takes it as it stands, so only what happens from now on changes a Status.
  if (!link.watchedSince) {
    await prisma.$transaction([
      ...moved.map(({ issueLink, card }) =>
        prisma.feedbackTrelloIssueLink.updateMany({
          where: { id: issueLink.id },
          data: { listId: card.idList, archived: card.closed },
        }),
      ),
      prisma.projectTrelloLink.updateMany({
        where: { id: link.id },
        data: { watchedSince: webhookId ? null : new Date() },
      }),
    ]);
    return { recorded: moved.length } as const;
  }

  const absent = [...cardIds].filter((cardId) => !boardCards.has(cardId));
  const changed = [
    ...moved.map(({ card }) => card.id),
    ...absent.slice(0, MAX_ABSENT_CARDS),
  ];

  if (changed.length > 0) {
    await inngest.send(
      changed.map((cardId) =>
        buildEvent(trelloWebhookCardEvent, {
          projectTrelloLinkId: link.id,
          cardId,
        }),
      ),
    );
  }

  return { changed: changed.length } as const;
}
