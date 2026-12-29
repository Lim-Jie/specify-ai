import { receivesTrelloWebhooks } from "../../_helpers/trello/webhook-callback-url";
import { prisma } from "@workspace/db";

/**
 * The Project links whose changes in Trello no webhook brings here, and that
 * have a card to look at. Empty on a server whose links all have a webhook.
 */
export async function listUnwatchedTrelloLinks(
  { installationId }: { installationId?: string } = {},
  db: typeof prisma = prisma,
) {
  return db.projectTrelloLink.findMany({
    where: {
      trelloInstallation: { id: installationId, healthState: "connected" },
      // A webhook registered when the server had a public address says nothing
      // once it has none.
      ...(receivesTrelloWebhooks("oauth") && { webhookId: null }),
      feedbackIssueLinks: { some: {} },
    },
    select: { id: true, trelloInstallationId: true },
    orderBy: { createdAt: "asc" },
  });
}

export type ListUnwatchedTrelloLinksOutput = Awaited<
  ReturnType<typeof listUnwatchedTrelloLinks>
>;
