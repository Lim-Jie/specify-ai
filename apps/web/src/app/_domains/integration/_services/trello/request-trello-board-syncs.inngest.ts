import { inngest } from "@/server/inngest";
import {
  buildEvent,
  trelloBoardsSyncRequestedEvent,
} from "@/server/inngest/events";
import { listUnwatchedTrelloLinks } from "./list-unwatched-trello-links";

/**
 * Changes made in Trello come back through webhooks, which an API key has none
 * of and a server without a public address never receives. This asks for a look
 * at those boards every minute, one job per Installation, so a slow or broken
 * connection holds back no other.
 */
export const requestTrelloBoardSyncs = inngest.createFunction(
  {
    id: "request-trello-board-syncs",
    // The next minute is the retry.
    retries: 0,
    triggers: [{ cron: "TZ=UTC * * * * *" }],
  },
  async ({ step }) => {
    const installationIds = await step.run("list-installations", async () => {
      const links = await listUnwatchedTrelloLinks();
      return [...new Set(links.map((link) => link.trelloInstallationId))];
    });
    if (installationIds.length === 0) return { requested: 0 };

    await step.sendEvent(
      "request-syncs",
      installationIds.map((installationId) =>
        buildEvent(trelloBoardsSyncRequestedEvent, { installationId }),
      ),
    );
    return { requested: installationIds.length };
  },
);
