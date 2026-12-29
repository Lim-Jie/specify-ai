import { receivesTrelloWebhooks } from "../../_helpers/trello/webhook-callback-url";
import { prisma } from "@workspace/db";
import { registerTrelloBoardWebhook } from "./register-trello-board-webhook";

type UnwatchedLink = {
  id: string;
  boardId: string;
  webhookId: string | null;
  watchedSince: Date | null;
  trelloInstallation: { organizationId: string; connectionMethod: string };
};

/**
 * A link whose webhook went with an earlier grant, or could not be registered,
 * gets a new one where this server can receive it. Tried at once after a
 * reconnection, then once an hour, since a refusal rarely mends itself. Returns
 * the id of the new webhook, or null.
 */
export async function registerMissingTrelloWebhook({
  id,
  boardId,
  webhookId,
  watchedSince,
  trelloInstallation: { organizationId, connectionMethod },
}: UnwatchedLink) {
  if (webhookId || !receivesTrelloWebhooks(connectionMethod)) return null;
  if (watchedSince && new Date().getUTCMinutes() !== 0) return null;

  try {
    const registeredId = await registerTrelloBoardWebhook(organizationId, {
      linkId: id,
      boardId,
    });
    await prisma.projectTrelloLink.updateMany({
      where: { id },
      data: { webhookId: registeredId, watchedSince: null },
    });
    return registeredId;
  } catch (error) {
    // The look at the board that follows finds out whether the grant is dead.
    console.error("[trello] could not register the webhook of link", id, error);
    return null;
  }
}
