import { prisma } from "@workspace/db";
import crypto from "crypto";
import { inngest } from "@/server/inngest";
import { buildEvent, trelloWebhookCardEvent } from "@/server/inngest/events";
import type { TrackerWebhookOutcome } from "../../_types/webhook-outcome";
import { runOncePerDelivery } from "../run-once-per-delivery";

/**
 * The reason the route turns into a 410, the one answer that makes Trello
 * delete the webhook. Trello disables a failing webhook only after 30 days, so
 * any other answer would keep a dead link's webhook calling us for a month.
 */
export const TRELLO_WEBHOOK_NO_PROJECT_LINK = "no_project_link";

type HandleTrelloWebhookInput = {
  /** The `link` query parameter of the callback URL. */
  linkId: string | null;
  /** The raw body, kept for the replay key when the action has no id. */
  rawBody: string;
  /** The parsed body. Trello's own payload types are not installed. */
  payload: unknown;
};

type TrelloWebhookPayload = {
  action?: {
    id?: string;
    type?: string;
    data?: {
      card?: { id?: string };
      old?: Record<string, unknown>;
    };
  };
  model?: { id?: string };
};

// The card changes the Status sync reads. A rename, a description edit, a due
// date or the complete mark change neither.
const TRACKED_CARD_FIELDS = ["idList", "closed"];

/**
 * Owns what happens after a Trello delivery is authentic: the Project link
 * lookup, replay protection and the action filter. The route keeps the
 * validation request, the signature and the HTTP mapping.
 *
 * The payload is a hint only: the Status sync re-reads the card from Trello, so
 * only the action type and the card id are taken from it.
 */
export async function handleTrelloWebhook({
  linkId,
  rawBody,
  payload,
}: HandleTrelloWebhookInput): Promise<TrackerWebhookOutcome> {
  const { action, model } = payload as TrelloWebhookPayload;

  if (!linkId) {
    return { status: "ignored", reason: TRELLO_WEBHOOK_NO_PROJECT_LINK };
  }

  const link = await prisma.projectTrelloLink.findUnique({
    where: { id: linkId },
    select: { id: true, boardId: true },
  });

  // Unlinked, disconnected, or a webhook whose removal failed. Also a webhook
  // on another board than the link's, which Specify never registers.
  if (!link || model?.id !== link.boardId) {
    return { status: "ignored", reason: TRELLO_WEBHOOK_NO_PROJECT_LINK };
  }

  // One board action reaches every link on that board, each through its own
  // webhook, so the link id is part of the key.
  return (
    (await runOncePerDelivery(
      `webhook:trello:${link.id}:${action?.id ?? hashOfBody(rawBody)}`,
      () => handleAction(link.id, action),
    )) ?? { status: "skipped", reason: "duplicate_delivery" }
  );
}

async function handleAction(
  projectTrelloLinkId: string,
  action: TrelloWebhookPayload["action"],
): Promise<TrackerWebhookOutcome> {
  const type = action?.type;

  const cardId = action?.data?.card?.id;
  if (!cardId) {
    return { status: "ignored", reason: `action:${type}` };
  }

  if (type === "updateCard") {
    const changed = Object.keys(action.data?.old ?? {});
    if (!changed.some((field) => TRACKED_CARD_FIELDS.includes(field))) {
      return {
        status: "ignored",
        reason: `card_change:${changed.sort().join(",")}`,
      };
    }
  } else if (type !== "deleteCard" && type !== "moveCardFromBoard") {
    return { status: "ignored", reason: `action:${type}` };
  }

  await inngest.send(
    buildEvent(trelloWebhookCardEvent, {
      projectTrelloLinkId,
      cardId,
    }),
  );

  return { status: "accepted" };
}

function hashOfBody(rawBody: string) {
  return crypto.createHash("sha256").update(rawBody).digest("hex");
}
