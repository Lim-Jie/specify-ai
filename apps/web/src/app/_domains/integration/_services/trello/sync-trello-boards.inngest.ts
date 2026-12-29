import { DomainError } from "@/server/errors/domain-errors";
import { inngest } from "@/server/inngest";
import { trelloBoardsSyncRequestedEvent } from "@/server/inngest/events";
import { listUnwatchedTrelloLinks } from "./list-unwatched-trello-links";
import { syncTrelloBoard } from "./sync-trello-board";
import { TrelloRequestError } from "./trello-request-error";

/** Looks at the linked boards of one Installation, one after the other. */
export const syncTrelloBoards = inngest.createFunction(
  {
    id: "sync-trello-boards",
    // The next minute is the retry, which also outlasts Trello's rate limit of
    // 100 requests per 10 seconds per token.
    retries: 0,
    singleton: { key: "event.data.installationId", mode: "skip" },
    triggers: [{ event: trelloBoardsSyncRequestedEvent }],
  },
  async ({ event, step }) => {
    const { installationId } = event.data;

    const links = await step.run("list-links", () =>
      listUnwatchedTrelloLinks({ installationId }),
    );

    let synced = 0;
    for (const { id } of links) {
      const { isBlocked } = await step.run(`sync-${id}`, async () => {
        try {
          return { ...(await syncTrelloBoard(id)), isBlocked: false };
        } catch (error) {
          console.error(
            "[trello] could not look at the board of link",
            id,
            error,
          );
          // A dead grant or the rate limit stops every board of the token, and
          // anything else this one only.
          return {
            reason: String(error),
            isBlocked:
              error instanceof DomainError ||
              (error instanceof TrelloRequestError && error.status === 429),
          };
        }
      });
      if (isBlocked) return { synced, stoppedAt: id };
      synced += 1;
    }

    return { synced };
  },
);
